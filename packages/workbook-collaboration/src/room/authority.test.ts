import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openSqliteWorkbookRoomStore } from "../node/sqlite";
import { openWorkbookRoom } from "./authority";
import type { WorkbookRoomCursor, WorkbookRoomEdit, WorkbookRoomMember, WorkbookRoomStore } from "./types";

const seed: WorkbookSnapshot = { version: 1, id: "orders", name: "Orders", revision: 0, sheets: [{ id: "orders", name: "Orders", cells: [] }] };
const origin = { revision: 0, sequence: 0 };

/** @param operationId - Logical request. @param basis - Confirmed cursor. @param address - A1 point. @param value - Literal to enter.
 * @param rebaseLiterals - Explicit direct input mode. @returns One native write request. */
function edit(operationId: string, basis: WorkbookRoomCursor, address: string, value: number, rebaseLiterals = false): WorkbookRoomEdit {
  return { operationId, kind: "edit", basis, rebaseLiterals, commands: [
    { name: "setCells", target: parseWorkbookRange("orders", address), params: { cells: [[{ kind: "value", value }]] } }
  ] };
}

/** @param id - Authenticated test participant. @returns A whole-workbook grant. */
function member(id: string): WorkbookRoomMember { return { id, name: id, readable: true, writable: id !== "reader" }; }

it("keeps a durable single undo for a fill mode switch and denies another author or stale head", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("sheet", { ...seed, sheets: [{ ...seed.sheets[0]!, cells: [
    { row: 0, column: 0, input: { kind: "value", value: 2 } },
    { row: 1, column: 0, input: { kind: "value", value: 99 } }
  ] }] });
  let room = await openWorkbookRoom({ id: "sheet", term: store.acquire("sheet"), store, member });
  try {
    await room.submit("Alice", { kind: "edit", operationId: "drag", basis: origin, commands: [
      { name: "fillCells", target: parseWorkbookRange("orders", "A1:A2"), params: { direction: "down", sourceLength: 1, mode: "series", overwrite: true } }
    ] });
    const basis = room.sync("Alice", origin).head;
    const request = { kind: "fill-mode", operationId: "copy", previousOperationId: "drag", mode: "copy", basis } as const;
    const proposed = { ...request, operationId: "proposed", mode: "generated", values: [{ row: 1, column: 0, value: "0012" }] } as const;
    await expect(room.submit("reader", proposed)).rejects.toMatchObject({ code: "permission-denied" });
    await expect(room.submit("Bob", proposed)).rejects.toMatchObject({ code: "operation-conflict" });
    await expect(room.submit("Alice", proposed)).rejects.toMatchObject({ code: "permission-denied" });
    await expect(room.submit("reader", request)).rejects.toMatchObject({ code: "permission-denied" });
    await expect(room.submit("Bob", request)).rejects.toMatchObject({ code: "operation-conflict" });
    const changed = await room.submit("Alice", request);
    expect(changed).toMatchObject({ sequence: 2, receipt: { baseRevision: 1, revision: 2, changedCells: 1 } });
    await expect(room.submit("Alice", request)).resolves.toEqual(changed);
    expect(store.entries("sheet", 1, 1)[0]?.entry.draft.changes.at(0)).toMatchObject({ before: { value: 3 }, after: { value: 2 } });
    await expect(room.submit("Alice", { ...request, operationId: "unconfirmed" })).rejects.toMatchObject({ code: "stale-revision" });

    room.destroy();
    await room.drain();
    room = await openWorkbookRoom({ id: "sheet", term: store.acquire("sheet"), store, member });
    await room.submit("Alice", { kind: "undo", operationId: "undo-fill", basis: room.sync("Alice", origin).head });
    expect(store.entries("sheet", 2, 1)[0]?.entry.draft.changes.at(0)).toMatchObject({ before: { value: 2 }, after: { value: 99 } });
    expect(room.sync("Alice", origin).history).toEqual({ undo: false, redo: true });
    await room.submit("Alice", { kind: "redo", operationId: "redo-fill", basis: room.sync("Alice", origin).head });
    expect(store.entries("sheet", 3, 1)[0]?.entry.draft.changes.at(0)).toMatchObject({ before: { value: 99 }, after: { value: 2 } });
    const newBasis = room.sync("Alice", origin).head;
    await expect(room.submit("Alice", { ...request, operationId: "after-redo", basis: newBasis }))
      .rejects.toMatchObject({ code: "operation-conflict" });
  } finally { room.destroy(); await room.drain(); store.close(); }
});

it("publishes dependent rules, links, names and chart sources in one reversible cut across a room restart", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  const source = parseWorkbookRange("orders", "A2:A3");
  const target = parseWorkbookRange("report", "D5:D6");
  store.create("sheet", { ...seed, sheets: [
    { ...seed.sheets[0]!, cells: [{ row: 1, column: 0, input: { kind: "value", value: 25 } }],
      hyperlinks: [{ row: 0, column: 1, hyperlink: { target: { kind: "worksheet", range: source } } }],
      validations: [{ range: parseWorkbookRange("orders", "B2:B6"), definition: { type: "list", source: { kind: "range", a1: "A2:A3" } } }] },
    { id: "report", name: "Report", cells: [] }
  ], definedNames: [{ id: "orders-net", name: "Net", target: { kind: "range", range: source } }],
  charts: [{ id: "cb348d31-3aac-4533-a2cc-746bc4428547", title: "Net", type: "column", legend: "bottom", grouping: "standard",
    dataLabels: false, blankPolicy: "gap", showHidden: false, binding: { series: [{ values: source }] },
    anchor: { sheetId: "report", from: { row: 9, column: 0, x: 0, y: 0 }, to: { row: 22, column: 6, x: 0, y: 0 } } }]
  });
  let room = await openWorkbookRoom({ id: "sheet", term: store.acquire("sheet"), store, member });
  const request: WorkbookRoomEdit = { kind: "edit", operationId: "cut", basis: origin, commands: [
    { name: "moveCells", target, params: { sourceSheetId: "orders", source: "A2:A3" } }
  ] };
  try {
    await expect(room.submit("reader", request)).rejects.toMatchObject({ code: "permission-denied" });
    const moved = await room.submit("Alice", request);
    expect(moved.sequence).toBe(1);
    await expect(room.submit("Alice", request)).resolves.toEqual(moved);
    const sync = room.sync("reader", origin);
    expect(sync.revisions).toHaveLength(1);
    expect(sync.revisions[0]?.entry.draft).toMatchObject({
      changes: expect.arrayContaining([expect.objectContaining({ hyperlink: {
        before: { target: { kind: "worksheet", range: source } }, after: { target: { kind: "worksheet", range: target } }
      } })]),
      validationChanges: [{ after: [{ definition: { source: { sheetId: "report", a1: "D5:D6" } } }] }],
      definedNameChanges: [{ after: { target: { range: target } } }],
      chartChanges: [{ after: { binding: { series: [{ values: target }] } } }]
    });
    room.destroy();
    await room.drain();
    room = await openWorkbookRoom({ id: "sheet", term: store.acquire("sheet"), store, member });
    const undo = await room.submit("Alice", { kind: "undo", operationId: "undo-cut", basis: sync.head });
    expect(undo.receipt).toMatchObject({
      changedCells: 3, definedNameChanges: [{ after: { target: { range: source } } }],
      validationChanges: [{ after: [{ definition: { source: { a1: "A2:A3" } } }] }],
      chartChanges: [{ after: { binding: { series: [{ values: source }] } } }]
    });
    const redo = await room.submit("Alice", { kind: "redo", operationId: "redo-cut", basis: room.sync("Alice", origin).head });
    expect(redo.receipt).toMatchObject({
      changedCells: 3, definedNameChanges: [{ after: { target: { range: target } } }],
      validationChanges: [{ after: [{ definition: { source: { sheetId: "report", a1: "D5:D6" } } }] }],
      chartChanges: [{ after: { binding: { series: [{ values: target }] } } }]
    });
  } finally { room.destroy(); await room.drain(); store.close(); }
});

it("uses the authenticated comment author and prevents undo from deleting someone else's reply", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("sheet", seed);
  const room = await openWorkbookRoom({ id: "sheet", term: store.acquire("sheet"), store,
    member: actor => ({ ...member(actor), moderateComments: actor === "Alice" }) });
  const target = parseWorkbookRange("orders", "C2");
  /** @param actor - Authenticated test account. @param name - Native command. @param params - Its explicit input.
   * @returns Accepted durable comment revision. */
  const submit = (actor: string, name: string, params: Readonly<Record<string, unknown>>) => room.submit(actor, {
    kind: "edit", operationId: name, basis: room.sync(actor, origin).head, commands: [{ name, target, params }]
  });
  try {
    expect(room.sync("Alice", origin).commentActor).toEqual({ id: "Alice", name: "Alice", moderate: true });
    expect(room.sync("Bob", origin).commentActor).toEqual({ id: "Bob", name: "Bob", moderate: false });
    expect(room.sync("reader", origin).commentActor).toBeUndefined();
    const root = await submit("Alice", "addCellComment", { text: "复核" });
    const thread = root.receipt.commentChanges![0]!.after!;
    expect(thread.messages[0]?.author).toEqual({ id: "Alice", name: "Alice" });
    await expect(submit("Bob", "editCellComment", { threadId: thread.id, messageId: thread.id, text: "越权编辑" }))
      .rejects.toMatchObject({ code: "permission-denied" });
    await expect(submit("reader", "replyToCellComment", { threadId: thread.id, text: "越权回复" }))
      .rejects.toMatchObject({ code: "permission-denied" });
    const replied = await submit("Bob", "replyToCellComment", { threadId: thread.id, text: "已复核" });
    const reply = replied.receipt.commentChanges?.[0]?.after?.messages[1];
    expect(reply?.author).toEqual({ id: "Bob", name: "Bob" });
    await expect(room.submit("Alice", { kind: "undo", operationId: "undo-root", basis: room.sync("Alice", origin).head }))
      .rejects.toMatchObject({ code: "operation-conflict" });
    const removed = await submit("Alice", "removeCellComment", { threadId: thread.id, messageId: reply?.id });
    expect(removed.receipt.commentChanges?.[0]?.after?.messages).toHaveLength(1);
    expect(room.sync("reader", origin).head.revision).toBe(3);
  } finally { room.destroy(); await room.drain(); store.close(); }
});

it("orders disjoint direct input, rejects stale reviewed work and keeps another author's literal ownership even on a no-op", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("sheet", seed);
  const room = await openWorkbookRoom({ id: "sheet", term: store.acquire("sheet"), store, member });
  try {
    const a = edit("a", origin, "A1", 5);
    const b = edit("b", origin, "B1", 8, true);
    const results = await Promise.all([room.submit("Alice", a), room.submit("Bob", b)]);
    expect(results.map(result => result.receipt.revision)).toEqual([1, 2]);
    await expect(room.submit("Alice", a)).resolves.toEqual(results[0]);
    await expect(room.submit("Alice", { ...a, commands: b.commands })).rejects.toMatchObject({ code: "operation-conflict" });
    await expect(room.submit("reader", edit("denied", origin, "C1", 9))).rejects.toMatchObject({ code: "permission-denied" });
    await expect(room.submit("Alice", edit("stale-reviewed", origin, "C1", 2))).rejects.toMatchObject({ code: "stale-revision" });
    await expect(room.submit("Bob", edit("overlap", origin, "A1", 2, true))).rejects.toMatchObject({ code: "stale-revision" });

    const undo = await room.submit("Alice", { kind: "undo", operationId: "undo-a", basis: room.sync("Alice", origin).head });
    expect(undo.receipt).toMatchObject({ revision: 3, changedCells: 1 });
    const entry = store.entries("sheet", 2, 1)[0]!;
    expect(entry.entry.draft.changes).toEqual([{ address: { sheetId: "orders", row: 0, column: 0 }, before: { kind: "value", value: 5 }, after: null }]);
    expect(room.sync("Bob", origin).history.undo).toBe(true);
    await room.submit("Alice", { kind: "redo", operationId: "redo-a", basis: room.sync("Alice", origin).head });
    const unchanged = await room.submit("Bob", edit("explicit-same", room.sync("Bob", origin).head, "A1", 5));
    expect(unchanged).toMatchObject({ sequence: 5, receipt: { baseRevision: 4, revision: 4, changedCells: 0 } });
    await expect(room.submit("Alice", { kind: "undo", operationId: "undo-with-conflict", basis: room.sync("Alice", origin).head }))
      .rejects.toMatchObject({ code: "operation-conflict" });
    expect(room.sync("Alice", origin).head).toEqual({ sequence: 5, revision: 4 });
  } finally { room.destroy(); await room.drain(); store.close(); }
});

it("checks an uncertain operation behind the writer without submitting, crossing authors or ignoring revocation", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("sheet", seed);
  let readable = true;
  let writable = true;
  let fail = true;
  const room = await openWorkbookRoom({
    id: "sheet", term: store.acquire("sheet"), store: { ...store, append(id, head, record) {
      if (fail) throw new Error("disk full");
      return store.append(id, head, record);
    } },
    member: id => ({ ...member(id), readable, writable })
  });
  const request = edit("lost", origin, "A1", 12);
  const seen: number[] = [];
  try {
    room.subscribe("Alice", event => seen.push(event.sequence));
    await expect(room.submit("Alice", request)).rejects.toThrow("disk full");
    fail = false;
    await expect(room.lookupReceipt!("Alice", request)).resolves.toBeNull();
    expect(store.head("sheet")).toMatchObject(origin);
    expect(room.sync("Alice", origin).history.undo).toBe(false);
    expect(seen).toEqual([]);

    const pending = room.submit("Alice", request);
    const waiting = room.lookupReceipt!("Alice", request);
    const accepted = await pending;
    expect(await waiting).toEqual(accepted);
    await expect(room.lookupReceipt!("Bob", request)).resolves.toBeNull();
    await expect(room.lookupReceipt!("Alice", edit("lost", origin, "A1", 13)))
      .rejects.toMatchObject({ code: "operation-conflict" });
    writable = false;
    await expect(room.lookupReceipt!("Alice", request)).resolves.toEqual(accepted);
    readable = false;
    await expect(room.lookupReceipt!("Alice", request)).rejects.toMatchObject({ code: "permission-denied" });
    expect(seen).toEqual([1]);
    expect(store.entries("sheet", 0, 5)).toHaveLength(1);
  } finally { room.destroy(); await room.drain(); store.close(); }
});

it("recovers an acknowledged-by-storage edit after an ambiguous return and fences the old writer", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "quirekit-workbook-room-"));
  const filename = path.join(directory, "rooms.sqlite");
  const connection = openSqliteWorkbookRoomStore(filename);
  let fail: "before" | "after" | undefined;
  const access: WorkbookRoomStore = {
    ...connection,
    append(id, expected, record) {
      if (fail === "before") throw new Error("write failed");
      const saved = connection.append(id, expected, record);
      if (fail === "after") throw new Error("reply unavailable");
      return saved;
    }
  };
  connection.create("sheet", seed);
  const first = await openWorkbookRoom({ id: "sheet", term: connection.acquire("sheet"), store: access, member });
  let second: Awaited<ReturnType<typeof openWorkbookRoom>> | undefined;
  try {
    let seen = 0;
    first.subscribe("Alice", () => { seen++; });
    const request = edit("retry-same-payload", origin, "A1", 12);
    fail = "before";
    await expect(first.submit("Alice", request)).rejects.toThrow("write failed");
    expect(first.sync("Alice", origin).head).toEqual(origin);
    expect(seen).toBe(0);
    fail = "after";
    await expect(first.submit("Alice", request)).rejects.toThrow("reply unavailable");
    expect(seen).toBe(0);
    expect(connection.head("sheet")).toMatchObject({ revision: 1, sequence: 1 });

    const reopened = openSqliteWorkbookRoomStore(filename);
    try {
      second = await openWorkbookRoom({ id: "sheet", term: reopened.acquire("sheet"), store: reopened, member });
      expect(() => first.sync("Alice", origin)).toThrow(/room owner/u);
      const initial = second.sync("Alice", null);
      expect(initial.head).toEqual({ sequence: 1, revision: 1 });
      expect(initial.revisions[0]?.entry.draft.changes[0]?.after).toEqual({ kind: "value", value: 12 });
      expect(initial.history.undo).toBe(true);
      expect(second.activity("Alice", {}).entries).toMatchObject([{ sequence: 1, author: "Alice", acceptedAt: expect.any(Number) }]);
      await expect(second.lookupReceipt!("Alice", request)).resolves.toMatchObject({ sequence: 1, receipt: { revision: 1 } });
      await expect(second.submit("Alice", request)).resolves.toMatchObject({ sequence: 1, receipt: { revision: 1 } });
      expect(reopened.entries("sheet", 0, 5)).toHaveLength(1);
    } finally { second?.destroy(); await second?.drain(); reopened.close(); }
  } finally {
    first.destroy(); await first.drain(); connection.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it("reauthorizes written ranges and withdraws reads for attached participants", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("sheet", seed);
  let allowA = true, canRead = true;
  const room = await openWorkbookRoom({
    id: "sheet", term: store.acquire("sheet"), store,
    member: id => ({
      id, name: id, writable: id !== "Bob", readable: id !== "Bob" || canRead,
      authorizeWrite: scopes => allowA || scopes.every(range => range.startColumn > 0)
    })
  });
  try {
    const seen: number[] = [];
    room.subscribe("Bob", revision => { seen.push(revision.sequence); });
    await room.submit("Alice", edit("allow", origin, "A1", 1));
    allowA = false;
    await expect(room.submit("Alice", edit("range-denial", { revision: 1, sequence: 1 }, "A1", 2))).rejects.toMatchObject({ code: "permission-denied" });
    canRead = false;
    await room.submit("Alice", edit("other-cell", { revision: 1, sequence: 1 }, "B1", 2));
    expect(seen).toEqual([1]);
    expect(() => room.sync("Bob", null)).toThrow(/no current workbook access/u);
    expect(() => room.activity("Bob", {})).toThrow(/no current workbook access/u);
    expect(() => room.projectSelection("Bob", null)).toThrow(/no current workbook access/u);
  } finally { room.destroy(); await room.drain(); store.close(); }
});

it("follows a cell through inserted rows and undo, with independent pagination and no no-op records", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("sheet", seed);
  const room = await openWorkbookRoom({ id: "sheet", term: store.acquire("sheet"), store, member });
  const a2 = { sheetId: "orders", row: 1, column: 0 };
  const a3 = { ...a2, row: 2 };
  /** @returns Current authorized room clock. */
  function head(): WorkbookRoomCursor { return room.sync("reader", null).head; }
  try {
    await room.submit("Alice", edit("write", head(), "A2", 10));
    await room.submit("Bob", { operationId: "insert", kind: "edit", basis: head(), commands: [
      { name: "insertRows", target: parseWorkbookRange("orders", "A2"), params: {} }
    ] });
    expect(() => room.activity("reader", { cell: a3, revision: 1 })).toThrow(/changed/u);
    expect(room.projectSelection("reader", { range: parseWorkbookRange("orders", "A2"), revision: 1 }).selection).toBeUndefined();
    expect(room.activity("reader", { cell: a3, revision: 2 }).entries).toMatchObject([
      { sequence: 2, author: "Bob", cell: { kind: "move", address: a3, previous: a2 } },
      { sequence: 1, author: "Alice", cell: { kind: "input", address: a2, before: null, after: { kind: "value", value: 10 } } }
    ]);
    await room.submit("Bob", { operationId: "reverse-insert", kind: "undo", basis: head() });
    await room.submit("Alice", edit("same", head(), "A2", 10));
    for (let offset = 0; offset < 11; offset++) {
      await room.submit("Alice", edit(`other-${offset}`, head(), "B1", offset));
    }
    const first = room.activity("reader", { cell: a2, revision: head().revision });
    expect(first.entries).toEqual([]);
    expect(first.next).toEqual({ before: 4, cell: a2 });
    await room.submit("Bob", edit("newer", head(), "C1", 5));
    expect(room.activity("reader", { cursor: first.next }).entries).toMatchObject([
      { sequence: 3, kind: "undo", cell: { kind: "move", address: a2, previous: a3 } },
      { sequence: 2, kind: "commit", cell: { kind: "move", address: a3, previous: a2 } },
      { sequence: 1, kind: "commit", cell: { kind: "input", address: a2 } }
    ]);
    const recent = room.activity("reader", {}).entries;
    expect(recent[0]).toMatchObject({ author: "Bob", changedCells: 1, acceptedAt: expect.any(Number) });
    expect(room.activity("reader", { cursor: { before: 5 } }).entries.map(entry => entry.sequence)).toEqual([3, 2, 1]);

    await room.submit("Bob", edit("rank", head(), "A3", 2));
    await room.submit("Bob", { operationId: "sort", kind: "edit", basis: head(), commands: [
      { name: "sortRows", target: parseWorkbookRange("orders", "A2:A3"), params: { keys: [{ column: "A", direction: "asc" }], header: false } }
    ] });
    expect(room.activity("reader", { cell: a3, revision: head().revision }).entries).toMatchObject([
      { categories: expect.arrayContaining(["position"]), cell: { kind: "move", address: a3, previous: a2 } }
    ]);
    await room.submit("Bob", edit("horizontal-key", head(), "B3", 1));
    await room.submit("Bob", { operationId: "horizontal-sort", kind: "edit", basis: head(), commands: [
      { name: "sortColumns", target: parseWorkbookRange("orders", "A3:B3"), params: { keys: [{ row: 3, direction: "asc" }] } }
    ] });
    const b3 = { ...a3, column: 1 };
    expect(room.activity("reader", { cell: b3, revision: head().revision }).entries).toMatchObject([
      { categories: expect.arrayContaining(["position"]), cell: { kind: "move", address: b3, previous: a3 } },
      { cell: { kind: "move", address: a3, previous: a2 } }
    ]);
    await room.submit("Bob", { operationId: "reverse-horizontal-sort", kind: "undo", basis: head() });
    expect(room.activity("reader", { cell: a3, revision: head().revision }).entries[0]?.cell).toMatchObject({ kind: "move", address: a3, previous: b3 });
  } finally { room.destroy(); await room.drain(); store.close(); }
});
