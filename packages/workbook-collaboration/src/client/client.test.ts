import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { createWorkbookImageAsset, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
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
