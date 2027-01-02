import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { createWorkbookImageAsset, parseWorkbookRange, type WorkbookCalculationFactory, type WorkbookCommandCall,
  type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openSqliteWorkbookRoomStore } from "../node/sqlite";
import { openWorkbookRoom } from "../room/authority";
import type { WorkbookRoom } from "../room/types";
import { connectWorkbookRoom } from "./client";
import type { WorkbookRoomTransport } from "./types";

const seed: WorkbookSnapshot = { version: 1, id: "linked-orders", name: "Sales", revision: 0, sheets: [
  { id: "orders", name: "订单", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "地区" } },
    { row: 0, column: 1, input: { kind: "value", value: "金额" } },
    { row: 1, column: 0, input: { kind: "value", value: "华东" } },
    { row: 1, column: 1, input: { kind: "value", value: 12 } },
    { row: 2, column: 0, input: { kind: "value", value: "华北" } },
    { row: 2, column: 1, input: { kind: "value", value: 6 } }
  ] },
  { id: "totals", name: "汇总", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=SUM('订单'!B2:B3)" } }] }
] };

/** @param room - Room using real workbook writes and durable storage. @param actor - Authenticated caller.
 * @returns In-process transport used to exercise independent replicas without a browser. */
function transport(room: WorkbookRoom, actor: string): WorkbookRoomTransport {
  return {
    async sync(after) { return room.sync(actor, after); },
    submit: operation => room.submit(actor, operation),
    subscribe: wake => room.subscribe(actor, wake),
    close() {}
  };
}

/** @param workbook - One independent client's native workbook. @param id - Logical operation.
 * @param commands - Accepted canonical commands. @returns Run after the replica applies the confirmed result. */
async function apply(workbook: WorkbookSession, id: string, commands: readonly WorkbookCommandCall[]) {
  const candidate = workbook.prepare({ operationId: id, baseRevision: workbook.revision, commands });
  try { return await workbook.commit(candidate.id); } finally { workbook.cancel(candidate.id); }
}

it("keeps a confirmed write durable when catch-up stays offline and only retries the read once", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", seed);
  const workbook = { calculation: openUniverWorkbookCalculation };
  const room = await openWorkbookRoom({ id: "orders", term: store.acquire("orders"), store, workbook,
    member: id => ({ id, name: id, readable: true, writable: true }) });
  const source = transport(room, "owner");
  let offline = true, failures = 0, writes = 0;
  const client = await connectWorkbookRoom({
    ...source, subscribe: () => () => {},
    submit(operation) { writes++; return source.submit(operation); },
    async sync(after) {
      if (after && offline) { failures++; throw new Error("offline"); }
      return source.sync(after);
    }
  }, { workbook, reconnect: false });
  const book = client.workbook;
  const total = { sheetId: "totals", row: 0, column: 0 };
  try {
    await expect(apply(book, "new-amount", [{ name: "setCells", target: parseWorkbookRange("orders", "B2"), params: { value: 40 } }]))
      .rejects.toThrow("操作已保存");
    expect({ failures, writes }).toEqual({ failures: 2, writes: 1 });
    expect(store.entries("orders", 0, 10)).toHaveLength(1);
    expect(client.state()).toMatchObject({ status: "disconnected", writable: false, cursor: { sequence: 0 } });
    expect(book.getReceipt("new-amount")).toBeUndefined();
    expect(book.readCell(total).result).toMatchObject({ value: 18 });
    await expect(client.refresh()).rejects.toThrow("操作已保存");
    expect({ failures, writes }).toEqual({ failures: 3, writes: 1 });
    offline = false;
    await client.refresh();
    expect(writes).toBe(1);
    expect(book.getReceipt("new-amount")).toMatchObject({ revision: 1 });
    expect(book.readCell(total).result).toMatchObject({ value: 46 });
    expect(client.state()).toMatchObject({ status: "ready", cursor: { sequence: 1 }, history: { undo: true } });
    offline = true;
    await expect(book.undo("undo-amount", 1)).rejects.toThrow("操作已保存");
    expect(book.getReceipt("undo-amount")).toBeUndefined();
    offline = false;
    await client.refresh();
    expect(await book.undo("undo-amount", 1)).toMatchObject({ revision: 2 });
    expect(writes).toBe(2);
    expect(book.readCell(total).result).toMatchObject({ value: 18 });
    expect(book.history()).toEqual({ undo: false, redo: true });
  } finally { await book.close(); room.destroy(); await room.drain(); store.close(); }
});

it("replays a confirmed paste after a local calculation interruption and retains a saved insertion across reconnect", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", seed);
  const room = await openWorkbookRoom({ id: "orders", term: store.acquire("orders"), store,
    workbook: { calculation: openUniverWorkbookCalculation },
    member: id => ({ id, name: id, readable: true, writable: true }) });
  const source = transport(room, "owner");
  const submitted: string[] = [], cursors: number[] = [];
  let failures = 1;
  const calculation: WorkbookCalculationFactory = async (snapshot, layout) => {
    const local = await openUniverWorkbookCalculation(snapshot, layout);
    return { ...local, async apply(changes, rules) {
      if (failures > 0) {
        failures--;
        await local.apply(changes.slice(0, 1), rules);
        throw new Error("Local recalculation interrupted");
      }
      await local.apply(changes, rules);
    } };
  };
  const client = await connectWorkbookRoom({
    ...source, subscribe: () => () => {},
    submit(operation) { submitted.push(operation.operationId); return source.submit(operation); },
    async sync(after) {
      if (after) cursors.push(after.sequence);
      return source.sync(after);
    }
  }, { workbook: { calculation } });
  const book = client.workbook, total = { sheetId: "totals", row: 0, column: 0 };
  const revisions: number[] = [];
  book.subscribe(({ receipt }) => revisions.push(receipt.revision));
  try {
    // Only this replica loses a solve. The authoritative SQLite log already contains both pasted rows.
    await apply(book, "paste", [{ name: "pasteCells", target: parseWorkbookRange("orders", "B2:B3"),
      params: { cells: [[{ kind: "value", value: 40 }], [{ kind: "value", value: 50 }]] } }]);
    expect(cursors).toEqual([0, 0]);
    expect(revisions).toEqual([1]);
    expect(book.readCell(total).result).toMatchObject({ value: 90 });
    expect(book.getReceipt("paste")).toMatchObject({ revision: 1 });

    // A second failure must leave the old coordinate space readable until an explicit sync succeeds.
    failures = 2;
    const change = book.prepare({ baseRevision: 1, operationId: "insert", commands: [
      { name: "insertRows", target: parseWorkbookRange("orders", "A2"), params: {} }
    ] });
    await expect(book.commit(change.id)).rejects.toThrow("操作已保存");
    expect(cursors).toEqual([0, 0, 1, 1]);
    expect(store.entries("orders", 0, 10)).toHaveLength(2);
    expect(client.state()).toMatchObject({ status: "disconnected", writable: false, cursor: { sequence: 1 }, coordinateRevision: 0 });
    expect(book.getReceipt("insert")).toBeUndefined();
    expect(book.readCell(total)).toMatchObject({ input: { formula: "=SUM('订单'!B2:B3)" }, result: { value: 90 } });
    await client.refresh();
    expect(client.state()).toMatchObject({ status: "ready", writable: true, cursor: { sequence: 2 }, coordinateRevision: 2 });
    expect(book.getReceipt("insert")).toMatchObject({ revision: 2 });
    await expect(book.commit(change.id, { rebaseLiterals: true })).rejects.toMatchObject({ code: "operation-conflict" });
    expect(await book.commit(change.id)).toEqual(book.getReceipt("insert"));
    expect(book.readCell(total)).toMatchObject({ input: { formula: "=SUM('订单'!B3:B4)" }, result: { value: 90 } });
    expect(submitted).toEqual(["paste", "insert"]);
    await book.undo("undo-insert", 2);
    expect(book.readCell(total).input).toMatchObject({ formula: "=SUM('订单'!B2:B3)" });
    await book.undo("undo-paste", 3);
    expect(book.readCell(total).result).toMatchObject({ value: 18 });
    expect(revisions).toEqual([1, 2, 3, 4]);
    expect(submitted).toEqual(["paste", "insert", "undo-insert", "undo-paste"]);
  } finally { await book.close(); room.destroy(); await room.drain(); store.close(); }
});

it("closes on access withdrawal during synchronization without retrying or exposing the accepted edit", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", seed);
  let readable = true, syncs = 0;
  const room = await openWorkbookRoom({ id: "orders", term: store.acquire("orders"), store,
    member: id => ({ id, name: id, readable, writable: true }) });
  const source = transport(room, "owner");
  const client = await connectWorkbookRoom({ ...source, subscribe: () => () => {},
    async submit(operation) {
      const response = await source.submit(operation);
      readable = false;
      return response;
    },
    async sync(after) {
      if (after) syncs++;
      return source.sync(after);
    }
  });
  try {
    await expect(apply(client.workbook, "amount", [{ name: "setCells", target: parseWorkbookRange("orders", "B2"), params: { value: 40 } }]))
      .rejects.toMatchObject({ code: "permission-denied" });
    expect(store.entries("orders", 0, 10)).toHaveLength(1);
    expect(syncs).toBe(1);
    expect(client.state().status).toBe("closed");
    expect(client.workbook.isOpen()).toBe(false);
    expect(client.workbook.getReceipt("amount")).toBeUndefined();
  } finally { await client.workbook.close(); room.destroy(); await room.drain(); store.close(); }
});

it("submits history only for the observed room revision and can retry a confirmed action", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", seed);
  const workbook = { calculation: openUniverWorkbookCalculation };
  const room = await openWorkbookRoom({ id: "orders", term: store.acquire("orders"), store, workbook,
    member: id => ({ id, name: id, readable: true, writable: true }) });
  const sent: string[] = [];
  const source = transport(room, "owner");
  const client = await connectWorkbookRoom({ ...source, submit(operation) {
    sent.push(operation.kind);
    return source.submit(operation);
  } }, { workbook });
  const book = client.workbook;
  try {
    await apply(book, "new-amount", [{ name: "setCells", target: parseWorkbookRange("orders", "B2"), params: { value: 40 } }]);
    expect(await book.undo("stale", 0)).toBeNull();
    const confirmed = await book.undo("undo-amount", 1);
    expect(confirmed?.revision).toBe(2);
    expect(await book.undo("undo-amount", 1)).toEqual(confirmed);
    expect(await book.redo("stale-redo", 1)).toBeNull();
    expect((await book.redo("redo-amount", 2))?.revision).toBe(3);
    expect(sent).toEqual(["edit", "undo", "redo"]);
  } finally { await book.close(); room.destroy(); await room.drain(); store.close(); }
});

it("reports a reverted fill to the author even when an earlier undo entry remains", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", seed);
  const workbook = { calculation: openUniverWorkbookCalculation };
  const room = await openWorkbookRoom({ id: "orders", term: store.acquire("orders"), store, workbook,
    member: id => ({ id, name: id, readable: true, writable: true }) });
  const client = await connectWorkbookRoom(transport(room, "owner"), { workbook });
  const book = client.workbook;
  try {
    await apply(book, "amount", [{ name: "setCells", target: parseWorkbookRange("orders", "B2"), params: { value: 40 } }]);
    const drag = await apply(book, "drag", [{ name: "fillCells", target: parseWorkbookRange("orders", "B2:B3"),
      params: { direction: "down", sourceLength: 1, mode: "copy", overwrite: true } }]);
    const request = { operationId: "formats", previousOperationId: drag.operationId, baseRevision: drag.revision, mode: "formats" } as const;
    const receipt = await book.changeFillMode(request);
    expect(receipt.fillReverted).toBe(true);
    expect(await book.changeFillMode(request)).toEqual(receipt);
    expect(book.history().undo).toBe(true);
    const total = { sheetId: "totals", row: 0, column: 0 };
    expect(book.readCell(total).result).toMatchObject({ value: 46 });
    await book.undo("undo-amount", receipt.revision);
    expect(book.readCell(total).result).toMatchObject({ value: 18 });
  } finally { await book.close(); room.destroy(); await room.drain(); store.close(); }
});

it("updates worksheet-protection support when a host upgrades at the same room cursor", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", seed);
  const workbook = { calculation: openUniverWorkbookCalculation };
  const room = await openWorkbookRoom({ id: "orders", term: store.acquire("orders"), store, workbook,
    member: id => ({ id, name: id, readable: true, writable: true, manageProtectedRanges: true }) });
  let upgraded = false;
  const client = await connectWorkbookRoom({ ...transport(room, "owner"), async sync(after) {
    const result = room.sync("owner", after);
    if (upgraded || !result.protection) return result;
    const { supportsWholeWorksheet: _, ...legacy } = result.protection;
    return { ...result, protection: legacy };
  } }, { workbook });
  try {
    const initial = client.state();
    expect(initial.protection?.supportsWholeWorksheet).toBe(false);
    upgraded = true;
    await client.refresh();
    expect(client.state().cursor).toEqual(initial.cursor);
    expect(client.state().protection?.supportsWholeWorksheet).toBe(true);
    expect(client.state().protection?.ranges).toBe(initial.protection?.ranges);
  } finally { await client.workbook.close(); room.destroy(); await room.drain(); store.close(); }
});

it("calculates a proposed edit privately and publishes it to other members only after commit", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", seed);
  const workbook = { calculation: openUniverWorkbookCalculation };
  const room = await openWorkbookRoom({
    id: "orders", term: store.acquire("orders"), store, workbook,
    member: id => ({ id, name: id, readable: true, writable: id === "Alice" })
  });
  const [editor, viewer] = await Promise.all([
    connectWorkbookRoom(transport(room, "Alice"), { workbook }), connectWorkbookRoom(transport(room, "Reader"), { workbook })
  ]);
  const total = { sheetId: "totals", row: 0, column: 0 };
  const commands: WorkbookCommandCall[] = [{ name: "setCells", target: parseWorkbookRange("orders", "B2"),
    params: { cells: [[{ kind: "value", value: 40 }]] } }];
  try {
    const candidate = editor.workbook.prepare({ operationId: "new-amount", baseRevision: 0, commands });
    await expect(editor.workbook.inspectCandidate(candidate.id, view => view.readCell(total).result)).resolves.toEqual({ status: "value", value: 46 });
    await viewer.refresh();
    expect(editor.workbook.revision).toBe(0);
    expect(viewer.workbook.readCell(total).result).toEqual({ status: "value", value: 18 });
    expect(() => viewer.workbook.prepare({ operationId: "viewer-trial", baseRevision: 0, commands })).toThrow(/write permission/u);
    await editor.workbook.commit(candidate.id);
    await viewer.refresh();
    expect(viewer.workbook.readCell(total).result).toEqual({ status: "value", value: 46 });
    await editor.workbook.undo("undo-amount");
    await viewer.refresh();
    expect(viewer.workbook.readCell(total).result).toEqual({ status: "value", value: 18 });
  } finally {
    await Promise.all([editor.workbook.close(), viewer.workbook.close()]);
    room.destroy(); await room.drain(); store.close();
  }
});

it("installs identical generated worksheet IDs, data, styles and formulas in two distinct calculated sessions", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", seed);
  const workbook = { calculation: openUniverWorkbookCalculation };
  let readerAccess = true;
  const room = await openWorkbookRoom({
    id: "orders", term: store.acquire("orders"), store, workbook,
    member: id => ({ id, name: id, readable: id !== "Reader" || readerAccess, writable: id !== "Reader" })
  });
  const [first, second, reader] = await Promise.all([
    connectWorkbookRoom(transport(room, "Alice"), { workbook }), connectWorkbookRoom(transport(room, "Bob"), { workbook }),
    connectWorkbookRoom(transport(room, "Reader"), { workbook })
  ]);
  try {
    const b2 = parseWorkbookRange("orders", "B2");
    const totals = { sheetId: "totals", row: 0, column: 0 };
    await apply(first.workbook, "format", [{ name: "setCellFormat", target: b2, params: { bold: true, numberFormat: "0.00", shrinkToFit: true } }]);
    await apply(first.workbook, "split", [{ name: "splitTable", target: parseWorkbookRange("orders", "A1:B3"),
      params: { column: "A", contents: "links" } }]);
    await second.refresh();
    await reader.refresh();
    const east = second.workbook.worksheets().find(sheet => sheet.name === "华东")!;
    const linked = { sheetId: east.id, row: 1, column: 1 };
    expect(first.workbook.snapshot()).toEqual(second.workbook.snapshot());
    expect(reader.workbook.snapshot()).toEqual(second.workbook.snapshot());
    expect(second.workbook.readFormat(linked)).toMatchObject({ bold: true, numberFormat: "0.00", shrinkToFit: true });
    expect(reader.workbook.readCell(linked).result).toEqual({ status: "value", value: 12 });
    expect(reader.workbook.isEditable()).toBe(false);
    await apply(second.workbook, "amount", [{ name: "setCells", target: b2, params: { cells: [[{ kind: "value", value: 21 }]] } }]);
    await first.refresh();
    expect(first.workbook.readCell(linked).result).toEqual({ status: "value", value: 21 });
    expect(first.workbook.readCell(totals).result).toEqual({ status: "value", value: 27 });
    await second.workbook.undo("undo-own-amount");
    await first.refresh();
    expect(first.workbook.readCell(totals).result).toEqual({ status: "value", value: 18 });
    expect(first.workbook.snapshot()).toEqual(second.workbook.snapshot());
    await apply(first.workbook, "toggle-fit", [{ name: "setCellFormat", target: b2, params: { shrinkToFit: false } }]);
    await Promise.all([second.refresh(), reader.refresh()]);
    const originalCell = { sheetId: "orders", row: 1, column: 1 };
    expect(second.workbook.readFormat(originalCell).shrinkToFit).toBe(false);
    expect(reader.workbook.readFormat(originalCell).shrinkToFit).toBe(false);
    await first.workbook.undo("undo-fit");
    await Promise.all([second.refresh(), reader.refresh()]);
    expect(second.workbook.readFormat(originalCell).shrinkToFit).toBe(true);
    expect(reader.workbook.readFormat(originalCell).shrinkToFit).toBe(true);
    readerAccess = false;
    await expect(reader.refresh()).rejects.toMatchObject({ code: "permission-denied" });
    expect(reader.workbook.isOpen()).toBe(false);
  } finally {
    await Promise.all([first.workbook.close(), second.workbook.close(), reader.workbook.close()]);
    room.destroy(); await room.drain(); store.close();
  }
});

it("rejects an oversized image before sending an operation and still accepts the next edit", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", seed);
  const room = await openWorkbookRoom({
    id: "orders", term: store.acquire("orders"), store,
    member: id => ({ id, name: id, readable: true, writable: true })
  });
  const channel = transport(room, "Alice");
  let sent = 0;
  const client = await connectWorkbookRoom({ ...channel,
    submit(operation) { sent++; return channel.submit(operation); }
  });
  try {
    const bytes = new Uint8Array(1_600_000);
    bytes.set(Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII="),
      character => character.charCodeAt(0)));
    const asset = createWorkbookImageAsset("photo", bytes);
    const target = parseWorkbookRange("orders", "H2");
    await expect(apply(client.workbook, "oversized-image", [{ name: "setCells", target,
      params: { cells: [[{ kind: "image", assetId: asset.id }]], imageAssets: [asset] }
    }])).rejects.toMatchObject({ code: "resource-limit" });
    expect(sent).toBe(0);
    expect(client.workbook.revision).toBe(0);
    expect(client.workbook.imageAsset(asset.id)).toBeUndefined();
    await apply(client.workbook, "small-edit", [{ name: "setCells", target, params: { cells: [[{ kind: "value", value: 42 }]] } }]);
    expect(sent).toBe(1);
    expect(client.workbook.revision).toBe(1);
  } finally {
    await client.workbook.close();
    room.destroy(); await room.drain(); store.close();
  }
});
