import { parseWorkbookRange, workbookDateSerial, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { expect, it } from "vitest";
import { openSqliteWorkbookRoomStore } from "../../node/sqlite";
import { openWorkbookRoom } from "../authority";
import type { WorkbookRoomMember } from "../types";
import { readWorkbookRoomCheckpoint } from "../versions/checkpoint";
import type { WorkbookCollectionDraft, WorkbookCollectionGrant } from "./types";

const seed: WorkbookSnapshot = { id: "payments", name: "回款", version: 1, revision: 0, dateSystem: "1904", sheets: [{
  id: "data", name: "回款", cells: ["编号", "金额", "日期", "状态"].map((value, column) => ({ row: 0, column, input: { kind: "value", value } }))
}] };
const draft: WorkbookCollectionDraft = { basis: { sequence: 0, revision: 0 }, header: parseWorkbookRange("data", "A1:D1"),
  title: "回款登记", fields: [{ kind: "text", required: true }, { kind: "number", required: true },
    { kind: "date", required: false }, { kind: "choice", required: true, choices: ["待确认", "已到账"] }] };

/** @param actor - Fixture principal. @returns Editor grant, with delegated form management reserved to the owner. */
function member(actor: string): WorkbookRoomMember {
  return { id: actor, name: actor, writable: actor !== "reader", readable: true, manageCollections: actor === "owner",
    manageProtectedRanges: actor === "owner", restoreVersions: actor === "owner" };
}

it("commits concurrent literal rows once, follows native coordinates and retains the owner's history after reopen", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("payments", seed);
  /** @returns Room authority initialized against the same durable log. */
  const open = () => openWorkbookRoom({ id: "payments", collectionForms: true, term: store.acquire("payments"), store, member });
  let room = await open();
  /** @returns Confirmed coordinate and value revision for the room. */
  const head = () => room.sync("owner", null).head;
  /** @param command - Workbench command against the active worksheet. @returns Accepted revision. */
  const edit = (command: WorkbookCommandCall) => room.submit("owner", { kind: "edit", basis: head(), operationId: uuidv4(), commands: [command] });
  /** @returns Retained workbook with form writes and native history applied. */
  const snapshot = () => readWorkbookRoomCheckpoint(store, "payments", head().sequence);
  const first = { id: uuidv4(), answers: ["0007", "12.5", "2026-12-02", "已到账"] };
  const second = { id: uuidv4(), answers: ["=1+2", "10", "", "待确认"] };
  try {
    expect(() => room.describeCollection("other-editor", draft)).toThrow();
    const form = room.describeCollection("owner", draft);
    const grant: WorkbookCollectionGrant = { id: uuidv4(), owner: "owner", form };
    /** @returns Form credential resolved on each write phase. */
    const resolve = () => grant;
    await edit({ name: "insertColumns", target: parseWorkbookRange("data", "B1"), params: { position: "before" } });
    await edit({ name: "moveColumns", target: parseWorkbookRange("data", "C1"), params: { destination: 2, replace: false } });
    expect(() => room.describeCollection("owner", draft)).toThrow();
    const [a, b, retry] = await Promise.all([room.collect(first, resolve), room.collect(second, resolve), room.collect(first, resolve)]);
    expect(a.sequence + 1).toBe(b.sequence);
    expect(retry).toEqual(a);
    await expect(room.collect({ ...first, answers: second.answers }, resolve)).rejects.toMatchObject({ code: "operation-conflict" });
    const sheet = (await snapshot()).sheets[0]!;
    expect(sheet.cells.filter(cell => cell.row > 0)).toEqual([
      { row: 1, column: 0, input: { kind: "value", value: "0007" } },
      { row: 1, column: 1, input: { kind: "value", value: 12.5 } },
      { row: 1, column: 3, input: { kind: "value", value: workbookDateSerial(2026, 12, 2, "1904") } },
      { row: 1, column: 4, input: { kind: "value", value: "已到账" } },
      { row: 2, column: 0, input: { kind: "value", value: "=1+2" } },
      { row: 2, column: 1, input: { kind: "value", value: 10 } },
      { row: 2, column: 4, input: { kind: "value", value: "待确认" } }
    ]);
    expect(sheet.formats).toContainEqual({ row: 1, column: 3, format: { numberFormat: "yyyy-mm-dd" } });
    expect(room.activity("reader", {}).entries.at(0)?.author).toBe("收集表 · 回款登记");

    room.destroy();
    await room.drain();
    room = await open();
    await expect(room.collect(first, resolve)).resolves.toEqual(a);
    await room.submit("owner", { kind: "undo", operationId: "undo-form-row", basis: head() });
    expect((await snapshot()).sheets[0]?.cells.some(cell => cell.row === 2)).toBe(false);
    await room.submit("owner", { kind: "redo", operationId: "redo-form-row", basis: head() });
    expect((await snapshot()).sheets[0]?.cells).toEqual(sheet.cells);
  } finally { room.destroy(); await room.drain(); store.close(); }
});

it("fails closed on invalid answers, in-flight revocation, protected cells and ambiguous headers", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("payments", seed);
  const room = await openWorkbookRoom({ id: "payments", collectionForms: true, term: store.acquire("payments"), store, member });
  const grant = { id: uuidv4(), owner: "owner", form: room.describeCollection("owner", draft) };
  /** @returns Published credential for this fixture. */
  const resolve = () => grant;
  /** @returns Confirmed revision after the last edit or permission change. */
  const head = () => room.sync("owner", null).head;
  const request = { id: uuidv4(), answers: ["0007", "5", "", "待确认"] };
  try {
    const original = head();
    for (const answers of [["", "5", "", "待确认"], ["X", "1e999", "", "待确认"], ["X", "5", "2026-02-29", "待确认"], ["X", "5", "", "其它"]]) {
      await expect(room.collect({ id: uuidv4(), answers }, resolve)).rejects.toMatchObject({ code: "invalid-input" });
    }
    let checks = 0;
    await expect(room.collect(request, () => ++checks < 3 ? grant : null)).rejects.toMatchObject({ code: "permission-denied" });
    expect(head()).toEqual(original);
    const protect = await room.submit("owner", { kind: "protect", operationId: "protect-amount", basis: head(),
      action: { kind: "add", range: parseWorkbookRange("data", "B2") } });
    await expect(room.collect(request, resolve)).rejects.toMatchObject({ code: "permission-denied" });
    expect(head().sequence).toBe(protect.sequence);
    await room.submit("owner", { kind: "edit", operationId: "change-heading", basis: head(), commands: [
      { name: "setCells", target: parseWorkbookRange("data", "A1"), params: { cells: [[{ kind: "value", value: "新编号" }]] } }
    ] });
    const changed = head();
    await expect(room.collect(request, resolve)).rejects.toMatchObject({ code: "operation-conflict" });
    expect(head()).toEqual(changed);
    expect((await readWorkbookRoomCheckpoint(store, "payments", changed.sequence)).sheets[0]?.cells).toHaveLength(4);
  } finally { room.destroy(); await room.drain(); store.close(); }
});
