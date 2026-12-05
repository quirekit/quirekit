import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { expect, it } from "vitest";
import { openSqliteWorkbookRoomStore } from "../../node/sqlite";
import { openWorkbookRoom } from "../authority";
import type { WorkbookRoomMember, WorkbookRoomProtect, WorkbookRoomStore } from "../types";
import { readWorkbookRoomCheckpoint } from "../versions/checkpoint";

const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "report", name: "订单",
  sheets: [{ id: "data", name: "订单", cells: [] }, { id: "total", name: "汇总", cells: [] }]
};

/** @param id - Verified host seat. @returns A room owner, a coeditor, or an authorized reader. */
function member(id: string): WorkbookRoomMember {
  return { id, name: id, readable: true, writable: id !== "reader", manageProtectedRanges: id === "owner", restoreVersions: id === "owner" };
}

/** @param range - Active sheet target. @param value - Authored input. @returns Shared manual and AI command. */
function set(range: string, value: string): WorkbookCommandCall {
  return { name: "setCells", target: parseWorkbookRange("data", range), params: { cells: [[{ kind: "value", value }]] } };
}

it("serializes owner protection, enforces every write, and keeps the correct bounds across structural history and a durable room restart", async () => {
  const dir = await mkdtemp(join(tmpdir(), "quirekit-range-protection-"));
  const filename = join(dir, "rooms.sqlite");
  const store = openSqliteWorkbookRoomStore(filename);
  store.create("book", seed);
  let rejectWrite = false;
  const access: WorkbookRoomStore = {
    ...store,
    append(id, head, record) { if (rejectWrite) throw new Error("storage write denied"); return store.append(id, head, record); }
  };
  let manageProtection = true;
  const room = await openWorkbookRoom({ id: "book", term: store.acquire("book"), store: access,
    member: id => ({ ...member(id), manageProtectedRanges: id === "owner" && manageProtection }) });
  /** @returns Latest room cursor independent of the member's write grant. */
  const head = () => room.sync("reader", null).head;
  /** @returns Protected bounds visible to an authorized collaborator. */
  const rules = () => room.sync("reader", head()).protection!.ranges;
  /** @param kind - Author's inverse direction. @param operationId - Fresh retry key. @returns Durable history outcome. */
  const history = (kind: "undo" | "redo", operationId: string) => room.submit("owner", { kind, operationId, basis: head() });
  try {
    const original = await room.submit("editor", { kind: "edit", operationId: "first-value", basis: head(), commands: [set("B2", "原值")] });
    const beforeGuard = head();
    const add: WorkbookRoomProtect = { kind: "protect", operationId: "guard", basis: beforeGuard,
      action: { kind: "add", range: parseWorkbookRange("data", "B2:B3") } };
    await expect(room.submit("reader", add)).rejects.toMatchObject({ code: "permission-denied" });
    await expect(room.submit("editor", add)).rejects.toMatchObject({ code: "permission-denied" });
    rejectWrite = true;
    await expect(room.submit("owner", add)).rejects.toThrow("storage write denied");
    expect(head()).toEqual(beforeGuard);
    expect(rules()).toEqual([]);
    rejectWrite = false;
    const protectedAt = await room.submit("owner", add);
    expect(protectedAt.receipt.revision).toBe(original.receipt.revision);
    await expect(room.submit("owner", add)).resolves.toEqual(protectedAt);
    await expect(room.submit("owner", { ...add, operationId: "older-review" })).rejects.toMatchObject({ code: "stale-revision" });
    expect(rules().map(rule => rule.range)).toEqual([parseWorkbookRange("data", "B2:B3")]);
    expect(room.activity("reader", { cell: { sheetId: "data", row: 1, column: 1 }, revision: head().revision }).entries[0]?.categories)
      .toEqual(["protectRange"]);

    await expect(room.submit("editor", { kind: "edit", operationId: "overlap", basis: beforeGuard, commands: [set("A1", "区域外"), set("B2", "越权")] }))
      .rejects.toMatchObject({ code: "permission-denied" });
    expect((await readWorkbookRoomCheckpoint(store, "book", head().sequence)).sheets[0]?.cells).toHaveLength(1);
    await expect(room.submit("editor", { kind: "undo", operationId: "undo-protected", basis: head() }))
      .rejects.toMatchObject({ code: "permission-denied" });
    const axis = { name: "insertRows", target: parseWorkbookRange("data", "A1"), params: { position: "before" } };
    await expect(room.submit("editor", { kind: "edit", operationId: "shift-protected", basis: head(), commands: [axis] }))
      .rejects.toMatchObject({ code: "permission-denied" });
    await room.submit("owner", { kind: "edit", operationId: "owner-shift", basis: head(), commands: [axis] });
    expect(rules().map(rule => rule.range)).toEqual([parseWorkbookRange("data", "B3:B4")]);

    await room.submit("owner", { kind: "edit", operationId: "remove-rows", basis: head(), commands: [
      { name: "deleteRows", target: parseWorkbookRange("data", "A3:A4"), params: {} }
    ] });
    expect(rules()).toEqual([]);
    manageProtection = false;
    await expect(history("undo", "undo-withdrawn-grant")).rejects.toMatchObject({ code: "permission-denied" });
    expect(rules()).toEqual([]);
    manageProtection = true;
    await history("undo", "undo-removal");
    await room.submit("owner", { kind: "protect", operationId: "second-rule", basis: head(),
      action: { kind: "add", range: parseWorkbookRange("data", "D3") } });
    await history("redo", "redo-removal");
    expect(rules()).toEqual([]);
    await history("undo", "undo-latest-removal");
    expect(rules().map(rule => rule.range)).toEqual([parseWorkbookRange("data", "B3:B4"), parseWorkbookRange("data", "D3")]);

    await room.submit("owner", { kind: "restore", operationId: "historical-content", sequence: 0, basis: head() });
    const restarted = openSqliteWorkbookRoomStore(filename);
    const replica = await openWorkbookRoom({ id: "book", term: restarted.acquire("book"), store: restarted, member });
    try {
      const current = replica.sync("editor", restarted.head("book")!);
      expect(current.protection?.ranges.map(rule => rule.range)).toEqual([parseWorkbookRange("data", "B3:B4"), parseWorkbookRange("data", "D3")]);
      const reject = { kind: "edit", operationId: "after-restart", basis: current.head, commands: [set("B3", "越权")] } as const;
      await expect(replica.submit("editor", reject)).rejects.toMatchObject({ code: "permission-denied" });
      const protectedId = current.protection!.ranges[0]!.id;
      const removal = { kind: "protect", operationId: "release", basis: current.head, action: { kind: "remove", id: protectedId } } as const;
      await expect(replica.submit("editor", removal)).rejects.toMatchObject({ code: "permission-denied" });
      await replica.submit("owner", removal);
      await expect(replica.submit("editor", reject)).resolves.toMatchObject({ receipt: { changedCells: 1 } });
      expect(replica.activity("reader", {}).entries.some(entry => entry.categories.includes("unprotectRange"))).toBe(true);
    } finally { replica.destroy(); await replica.drain(); restarted.close(); }
  } finally { room.destroy(); await room.drain(); store.close(); await rm(dir, { force: true, recursive: true }); }
});

it("checks the protected formulas rewritten indirectly by an edit on another worksheet", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("book", { ...seed, sheets: [seed.sheets[0]!, { ...seed.sheets[1]!, cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "='订单'!B2" } }
  ] }] });
  const room = await openWorkbookRoom({ id: "book", term: store.acquire("book"), store, member,
    workbook: { calculation: openUniverWorkbookCalculation } });
  try {
    await room.submit("owner", { kind: "protect", operationId: "protect-formula", basis: room.sync("owner", null).head,
      action: { kind: "add", range: parseWorkbookRange("total", "A1") } });
    const basis = room.sync("editor", null).head;
    const splice = { kind: "edit", operationId: "move-source", basis, commands: [
      { name: "insertRows", target: parseWorkbookRange("data", "A1"), params: { position: "before" } }
    ] } as const;
    await expect(room.submit("editor", splice)).rejects.toMatchObject({ code: "permission-denied" });
    expect(room.sync("reader", null).head).toEqual(basis);
    const permitted = await room.submit("owner", splice);
    const result = await readWorkbookRoomCheckpoint(store, "book", permitted.sequence);
    expect(result.sheets[1]?.cells[0]?.input).toMatchObject({ kind: "formula", formula: expect.stringMatching(/B3$/u) });
  } finally { room.destroy(); await room.drain(); store.close(); }
});

it("keeps whole worksheet protection over newly inserted cells and the exposed tail", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("book", seed);
  const room = await openWorkbookRoom({ id: "book", term: store.acquire("book"), store, member });
  /** @returns The latest room position for an ordinary coeditor. */
  const synced = () => room.sync("editor", null);
  const full = parseWorkbookRange("data", "A1:XFD1048576");
  const partial = parseWorkbookRange("data", "B2");
  const corner = parseWorkbookRange("data", "A1");
  try {
    expect(synced().protection?.supportsWholeWorksheet).toBe(true);
    for (const [operationId, range] of [["partial", partial], ["whole", full]] as const) {
      await room.submit("owner", { kind: "protect", operationId, basis: synced().head, action: { kind: "add", range } });
    }
    const whole = synced().protection!.ranges[1]!;
    await room.submit("owner", { kind: "edit", operationId: "insert-corner", basis: synced().head, commands: [
      { name: "insertRows", target: corner, params: { position: "before" } },
      { name: "insertColumns", target: corner, params: { position: "before" } }
    ] });
    await expect(room.submit("editor", { kind: "edit", operationId: "write-new-corner", basis: synced().head,
      commands: [set("A1", "越权")] })).rejects.toMatchObject({ code: "permission-denied" });
    expect(synced().protection!.ranges[1]).toEqual(whole);
    expect(synced().protection!.ranges[0]!.range).toEqual(parseWorkbookRange("data", "C3"));

    await room.submit("owner", { kind: "undo", operationId: "undo-corner", basis: synced().head });
    expect(synced().protection!.ranges[1]).toEqual(whole);
    expect(synced().protection!.ranges[0]!.range).toEqual(partial);
    await room.submit("owner", { kind: "redo", operationId: "redo-corner", basis: synced().head });
    await room.submit("owner", { kind: "edit", operationId: "delete-corner", basis: synced().head, commands: [
      { name: "deleteRows", target: corner, params: {} }, { name: "deleteColumns", target: corner, params: {} }
    ] });
    await expect(room.submit("editor", { kind: "edit", operationId: "write-tail", basis: synced().head,
      commands: [set("XFD1048576", "越权")] })).rejects.toMatchObject({ code: "permission-denied" });
    expect(synced().protection!.ranges[1]).toEqual(whole);

    await room.submit("owner", { kind: "protect", operationId: "release-whole", basis: synced().head,
      action: { kind: "remove", id: whole.id } });
    expect(synced().protection!.ranges.map(rule => rule.range)).toEqual([partial]);
    await expect(room.submit("editor", { kind: "edit", operationId: "write-after-release", basis: synced().head,
      commands: [set("A1", "可编辑")] })).resolves.toMatchObject({ receipt: { changedCells: 1 } });
    await expect(room.submit("editor", { kind: "edit", operationId: "write-partial", basis: synced().head,
      commands: [set("B2", "越权")] })).rejects.toMatchObject({ code: "permission-denied" });
  } finally { room.destroy(); await room.drain(); store.close(); }
});
