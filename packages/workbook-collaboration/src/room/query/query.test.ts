import { parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { expect, it } from "vitest";
import { openSqliteWorkbookRoomStore } from "../../node/sqlite";
import { openWorkbookRoom } from "../authority";
import type { WorkbookQueryDraft } from "./types";

const rows = [["编号", "地区", "金额", "备注"], ["0007", "华东", 100, "内审"], ["0008", "华南", 200, "已核"],
  ["0009", "华东", 300, "待复核"], ["0010", "华西", 400, "未发布"]];
const seed: WorkbookSnapshot = { id: "worksheet-query", name: "订单", version: 1, revision: 0,
  sheets: [{ id: "data", name: "明细", cells: rows.flatMap((columns, row) => columns.map((value, column) => ({ row, column,
    input: { kind: "value" as const, value }
  }))) }, { id: "reference", name: "说明", cells: [] }] };
const draft: WorkbookQueryDraft = {
  basis: { sequence: 0, revision: 0 }, range: parseWorkbookRange("data", "A1:D4"), title: "订单查询", criteria: [0, 1], results: [2]
};

it("keeps the exact authorized record scope through inserts and full-row sorting, and retires an ambiguous structure", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create(seed.id, seed);
  let permitted = true;
  const room = await openWorkbookRoom({ id: seed.id, term: store.acquire(seed.id), store,
    worksheetQueries(result) { return result.status === "value" ? String(result.value ?? "") : ""; },
    member(id) { return { id, name: id, readable: true, writable: true, manageQueries: permitted && id === "owner" }; }
  });
  /** @returns Confirmed cursor for native edits. */
  const head = () => room.sync("owner", null).head;
  /** @param a1 - Selection on the source worksheet. @returns Worksheet range in native coordinates. */
  const range = (a1: string) => parseWorkbookRange("data", a1);
  /** @param command - Existing workbook command. @returns Confirmed room receipt. */
  const edit = (command: WorkbookCommandCall) => room.submit("owner", { kind: "edit", basis: head(), operationId: uuidv4(), commands: [command] });
  const queries = room.queries!;
  try {
    expect(() => queries.describe("editor", draft)).toThrow();
    expect(() => queries.describe("owner", { ...draft, results: [4] })).toThrow();
    const binding = queries.describe("owner", draft);
    const grant = { id: uuidv4(), owner: "owner", binding };
    /** @param id - Visible order identifier. @param region - Required region. @returns Bounded read-only answer. */
    const lookup = (id = "0007", region = "华东") => queries.search(() => grant, [id, region]);
    await expect(lookup()).resolves.toEqual({ values: ["100"] });
    await expect(lookup("0010", "华西")).resolves.toEqual({ values: null });
    expect(head()).toEqual(draft.basis);

    await edit({ name: "insertRows", target: range("A1"), params: { position: "before" } });
    expect(() => queries.describe("owner", draft)).toThrow();
    await edit({ name: "insertColumns", target: range("C2"), params: { position: "before" } });
    await expect(lookup()).resolves.toEqual({ values: ["100"] });
    await edit({ name: "moveRows", target: range("A2:A5"), params: { destination: 7, replace: false } });
    await expect(lookup()).resolves.toEqual({ values: ["100"] });
    await expect(lookup("0010", "华西")).resolves.toEqual({ values: null });
    await room.submit("owner", { kind: "undo", basis: head(), operationId: uuidv4() });
    await expect(lookup()).resolves.toEqual({ values: ["100"] });
    await edit({ name: "sortRows", target: range("A2:E5"), params: { header: true, keys: [{ column: "D", direction: "desc" }] } });
    await expect(lookup()).resolves.toEqual({ values: ["100"] });

    await edit({ name: "deleteRows", target: range("A5"), params: {} });
    await expect(lookup()).resolves.toEqual({ values: null });
    await room.submit("owner", { kind: "undo", basis: head(), operationId: uuidv4() });
    await expect(lookup()).resolves.toEqual({ values: ["100"] });
    await edit({ name: "setWorksheetDimension", target: range("A5"), params: { axis: "row", hidden: true } });
    await expect(lookup()).resolves.toEqual({ values: null });
    await room.submit("owner", { kind: "undo", basis: head(), operationId: uuidv4() });
    await expect(lookup()).resolves.toEqual({ values: ["100"] });
    await edit({ name: "setCells", target: range("A4:B4"), params: { cells: [[{ kind: "value", value: "0007" }, { kind: "value", value: "华东" }]] } });
    await expect(lookup()).resolves.toEqual({ values: null });
    await room.submit("owner", { kind: "undo", basis: head(), operationId: uuidv4() });
    await expect(lookup()).resolves.toEqual({ values: ["100"] });

    permitted = false;
    await expect(lookup()).rejects.toMatchObject({ code: "permission-denied" });
    permitted = true;
    await edit({ name: "sortRows", target: range("A2:B5"), params: { header: true, keys: [{ column: "A", direction: "asc" }] } });
    await expect(lookup()).rejects.toMatchObject({ code: "operation-conflict" });
    expect(() => queries.form(grant)).toThrow();
  } finally { room.destroy(); await room.drain(); store.close(); }
});

it("waits for authoritative calculation and rechecks a guest credential in the same room lane", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  const [sheet, reference] = seed.sheets;
  store.create(seed.id, { ...seed, sheets: [{ ...sheet!, cells: sheet!.cells.map(cell => cell.row === 1 && cell.column === 2
    ? { ...cell, input: { kind: "formula", formula: "=E2*2" } } : cell) }, reference!] });
  let start!: () => void, resume!: () => void, calculated = 100;
  const applying = new Promise<void>(resolve => { start = resolve; });
  const waiting = new Promise<void>(resolve => { resume = resolve; });
  const room = await openWorkbookRoom({
    id: seed.id, term: store.acquire(seed.id), store,
    worksheetQueries(result) { return result.status === "value" ? String(result.value ?? "") : ""; },
    member(id) { return { id, name: id, readable: true, writable: true, manageQueries: id === "owner" }; },
    workbook: { async calculation() {
      return {
        read() { return { status: "value", value: calculated }; },
        translate(formula) { return formula; },
        async apply() { start(); await waiting; calculated = 200; },
        close() {}
      };
    } }
  });
  const queries = room.queries!;
  try {
    const grant = { id: uuidv4(), owner: "owner", binding: queries.describe("owner", draft) };
    const write = room.submit("owner", { kind: "edit", basis: draft.basis, operationId: uuidv4(), commands: [
      { name: "setCells", target: parseWorkbookRange("data", "E2"), params: { cells: [[{ kind: "value", value: 100 }]] } }
    ] });
    await applying;
    let resolved = 0, enabled = true;
    const lookup = queries.search(() => { resolved++; return grant; }, ["0007", "华东"]);
    const revoked = expect(queries.search(() => enabled ? grant : null, ["0007", "华东"])).rejects.toMatchObject({ code: "permission-denied" });
    expect(resolved).toBe(0);
    enabled = false;
    resume();
    await write;
    await expect(lookup).resolves.toEqual({ values: ["200"] });
    await revoked;
    expect(room.sync("owner", null).head.sequence).toBe(1);
  } finally { resume(); room.destroy(); await room.drain(); store.close(); }
});
