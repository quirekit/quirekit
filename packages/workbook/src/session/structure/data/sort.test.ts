import { expect, it } from "vitest";
import { parseWorkbookRange } from "../../../model/range";
import type { WorkbookSnapshot } from "../../../model/types";
import { openWorkbook } from "../../session";

const sheetId = "orders";
const range = parseWorkbookRange(sheetId, "A1:C6");
const seed: WorkbookSnapshot = {
  id: "ledger", name: "Ledger", version: 1, revision: 0,
  sheets: [{ id: sheetId, name: "Orders", cells: [
    ["Order", "Amount", "Group"], ["0012", 125, "Shown"], ["0013", 50, "Shown"], ["0014", 200, "Hidden"], ["0015", 75, "Shown"], ["Total", 450, ""]
  ].flatMap((values, row) => values.map((value, column) => ({ row, column, input: { kind: "value", value } }))),
  formats: [{ row: 2, column: 0, format: { background: "#FFFFFF", color: "#4532AB" } }, { row: 3, column: 0, format: { background: "#EEBB33" } }] }],
  structuredTables: [{ id: "table", name: "OrderTable", range, columns: ["Order", "Amount", "Group"], header: true, totals: true, showFilter: true,
    filter: { range: { ...range, endRow: 4 }, columns: [{ column: 2, rule: { kind: "values", blanks: false, values: ["Shown"] } }], hiddenRows: [3] } }]
};

it("sorts the full native table body by direct colors, leaving the totals, bands and hidden slots in place", async () => {
  const workbook = await openWorkbook(seed);
  /** @returns Orders in physical row order, including the header and total. */
  const orders = () => [...workbook.readInputCells(parseWorkbookRange(sheetId, "A1:A6"))].map(cell => cell.input);
  const original = orders();
  try {
    expect(workbook.sortColorChoices(parseWorkbookRange(sheetId, "A2:A5"), "fill")).toEqual([
      { color: null, count: 2 }, { color: "#FFFFFF", count: 1 }
    ]);
    const candidate = workbook.prepare({ operationId: "color-sort", baseRevision: 0, commands: [
      { name: "setCellFormat", target: parseWorkbookRange(sheetId, "A5"), params: { background: "#EEBB33" } },
      { name: "sortRows", target: range, params: { header: true, keys: [
        { column: "A", source: "fill", color: "#ffffff", position: "first" },
        { column: "A", source: "fill", color: null, position: "last" },
        { column: "B", direction: "desc" }
      ] } }
    ] });
    expect(candidate.sortedRanges).toEqual([parseWorkbookRange(sheetId, "A2:C5")]);
    expect(orders()).toEqual(original);
    await workbook.commit(candidate.id);
    expect(orders()).toEqual([original[0], original[2], original[4], original[3], original[1], original[5]]);
    expect(workbook.snapshot().structuredTables?.[0]?.sorts?.table).toEqual({
      range: parseWorkbookRange(sheetId, "A2:C5"),
      keys: [{ column: "A", source: "fill", color: "#FFFFFF", position: "first" },
        { column: "A", source: "fill", color: null, position: "last" }, { column: "B", direction: "desc" }]
    });
    expect([...workbook.readInputCells(parseWorkbookRange(sheetId, "B2:B6"))].map(cell => cell.input)).toEqual(
      [50, 75, 200, 125, 450].map(value => ({ kind: "value", value })));
    expect(workbook.readFormat({ sheetId, row: 1, column: 0 })).toMatchObject({ background: "#FFFFFF", color: "#4532AB" });
    expect(workbook.readFormat({ sheetId, row: 2, column: 0 }).background).toBe("#EEBB33");
    expect(workbook.filteredRows(sheetId)).toEqual([3]);
    await workbook.undo("undo-color-sort");
    expect(orders()).toEqual(original);
    expect(workbook.snapshot().structuredTables).toEqual(seed.structuredTables);
  } finally { await workbook.close(); }
});

it("rejects partial table sorts and rechecks the workbook's write grant after preview", async () => {
  let writable = true;
  const workbook = await openWorkbook(seed, { authorizeWrite: () => writable });
  const params = { header: false, keys: [{ column: "A", source: "font", color: "#4532AB", position: "first" }] };
  try {
    expect(() => workbook.prepare({ operationId: "partial", baseRevision: 0, commands: [
      { name: "sortRows", target: parseWorkbookRange(sheetId, "A2:B5"), params }
    ] })).toThrow(/完整数据区/u);
    expect(() => workbook.prepare({ operationId: "native-columns", baseRevision: 0, commands: [
      { name: "sortColumns", target: range, params: { keys: [{ row: 2, direction: "asc" }] } }
    ] })).toThrow(/原生表/u);
    const editable = workbook.prepare({ operationId: "reviewed", baseRevision: 0, commands: [
      { name: "sortRows", target: parseWorkbookRange(sheetId, "A2:C5"), params }
    ] });
    writable = false;
    await expect(workbook.commit(editable.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

it("keeps independent table and filter criteria through replay, permission checks and undo", async () => {
  const workbook = await openWorkbook(seed);
  const body = parseWorkbookRange(sheetId, "A2:C5");
  const direct = { range: body, keys: [{ column: "B", direction: "asc" }] };
  const nested = { range: body, caseSensitive: true, keys: [{ column: "A", direction: "asc" }] };
  const layout = workbook.structuredTableLayouts(sheetId);
  /** @param name - Native command. @param target - Exact authorized range. @param params - Validated command parameters. @returns Its receipt. */
  async function edit(name: string, target: typeof body, params: unknown) {
    return workbook.commit(workbook.prepare({ operationId: String(workbook.revision) + name, baseRevision: workbook.revision,
      commands: [{ name, target, params }] }).id);
  }
  /** @returns Physical amounts including hidden data and the total. */
  function amounts() {
    return [...workbook.readInputCells(parseWorkbookRange(sheetId, "B2:B6"))].map(({ input }) => input);
  }
  try {
    const original = amounts();
    const saved = await edit("sortRows", body, { scope: "filter", header: false, caseSensitive: true, keys: nested.keys });
    expect(saved).toMatchObject({ changedCells: 0, revision: 1, structuredTableChanges: [{ after: { sorts: { filter: nested } } }] });
    expect(workbook.structuredTableLayouts(sheetId)).toBe(layout);
    await edit("sortRows", body, { header: false, keys: direct.keys });
    expect(amounts()).toEqual([original[1], original[3], original[2], original[0], original[4]]);
    expect(workbook.directory().structuredTables?.[0]?.sorts).toEqual({ table: direct, filter: nested });
    await expect(edit("reapplyStructuredTableSort", range, { tableId: "table", scope: "filter" })).rejects.toMatchObject({ code: "invalid-input" });
    await expect(edit("reapplyStructuredTableSort", body, { tableId: "other-table", scope: "filter" })).rejects.toMatchObject({ code: "invalid-input" });
    await expect(edit("reapplyWorksheetSort", body, { scope: "filter" })).rejects.toMatchObject({ code: "invalid-input" });
    await edit("reapplyStructuredTableSort", body, { tableId: "table", scope: "filter" });
    expect(amounts()).toEqual(original);
    expect(workbook.filteredRows(sheetId)).toEqual([3]);
    await workbook.undo("undo-table-reapply");
    expect(amounts()).toEqual([original[1], original[3], original[2], original[0], original[4]]);
    expect(workbook.snapshot().structuredTables?.[0]?.sorts).toEqual({ table: direct, filter: nested });
  } finally { await workbook.close(); }
});

it("keeps surviving sort keys at the resized range and removes criteria of a disabled table filter", async () => {
  const body = parseWorkbookRange(sheetId, "A2:C5");
  const table = { ...seed.structuredTables![0]!, range: parseWorkbookRange(sheetId, "A1:C5"), totals: false, sorts: {
    table: { range: body, keys: [{ column: "B", direction: "asc" }, { column: "C", direction: "desc" }] },
    filter: { range: body, keys: [{ column: "A", direction: "desc" }] }
  } } as const;
  const workbook = await openWorkbook({ ...seed, structuredTables: [table] });
  try {
    const target = parseWorkbookRange(sheetId, "A1:B4");
    await workbook.commit(workbook.prepare({ operationId: "narrow-table", baseRevision: 0, commands: [
      { name: "setStructuredTable", target, params: { id: "table", showFilter: false } }
    ] }).id);
    expect(workbook.snapshot().structuredTables?.[0]?.sorts).toEqual({ table: { range: parseWorkbookRange(sheetId, "A2:B4"),
      keys: [{ column: "B", direction: "asc" }] } });
    await workbook.undo("undo-narrow-table");
    expect(workbook.snapshot().structuredTables?.[0]?.sorts).toEqual(table.sorts);
    expect(workbook.filteredRows(sheetId)).toEqual([3]);
  } finally { await workbook.close(); }
});

it("sorts column records by worksheet rows, preserving hidden columns and exact undo", async () => {
  const rows = [["Metric", "Beta", "Gamma", "Hidden", "Alpha", "Delta"], ["Priority", 2, 1, 0, 2, 3], ["Receipt", 9, 12, 100, 6, 4]];
  const target = parseWorkbookRange(sheetId, "B1:F3");
  const candidate = { operationId: "period-sort", commands: [{ name: "sortColumns", target,
    params: { keys: [{ row: 2, direction: "asc" }, { row: 3, direction: "asc" }] } }] };
  let writable = true;
  const workbook = await openWorkbook({ ...seed, structuredTables: [], sheets: [{ id: sheetId, name: "Periods",
    cells: rows.flatMap((values, row) => values.map((value, column) => ({ row, column, input: { kind: "value", value } }))),
    formats: [{ row: 2, column: 1, format: { background: "#FFCC88" } }],
    dimensions: { rows: [], columns: [{ first: 3, last: 3, hidden: true }] }
  }] }, { authorizeWrite: () => writable });
  /** @returns All period labels in physical order, including the hidden column. */
  function periods() {
    return workbook.readRange(parseWorkbookRange(sheetId, "A1:F1")).cells.map(cell => cell.result);
  }
  try {
    const original = periods();
    const prepared = workbook.prepare({ ...candidate, baseRevision: 0 });
    expect(prepared.sortedColumnRanges).toEqual([target]);
    expect(periods()).toEqual(original);
    writable = false;
    await expect(workbook.commit(prepared.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(periods()).toEqual(original);
    writable = true;
    await workbook.commit(workbook.prepare({ ...candidate, operationId: "permitted-period-sort", baseRevision: 0 }).id);
    expect(periods()).toEqual([original[0], original[2], original[4], original[3], original[1], original[5]]);
    expect(workbook.readFormat({ sheetId, row: 2, column: 4 }).background).toBe("#FFCC88");
    expect(workbook.isCellHidden({ sheetId, row: 2, column: 3 })).toBe(true);
    expect(workbook.sortColorChoices(parseWorkbookRange(sheetId, "B3:F3"), "fill", "column")).toEqual([
      { color: null, count: 3 }, { color: "#FFCC88", count: 1 }
    ]);
    await workbook.undo("undo-period-sort");
    expect(periods()).toEqual(original);
    await workbook.redo("redo-period-sort");
    expect(periods()[1]).toEqual(original[2]);
    await workbook.commit(workbook.prepare({ operationId: "color-periods", baseRevision: workbook.revision, commands: [
      { name: "sortColumns", target, params: { keys: [{ row: 3, source: "fill", color: "#ffcc88", position: "last" }] } }
    ] }).id);
    expect(periods()).toEqual([original[0], original[2], original[4], original[3], original[5], original[1]]);
    expect(workbook.readFormat({ sheetId, row: 2, column: 5 }).background).toBe("#FFCC88");
  } finally { await workbook.close(); }
});

it("publishes criteria even when the filter body is already sorted, then reapplies them to current values", async () => {
  const filter = parseWorkbookRange(sheetId, "A1:C6");
  const body = parseWorkbookRange(sheetId, "A2:C6");
  const book = await openWorkbook({ ...seed, structuredTables: [], sheets: [{
    ...seed.sheets[0]!, autoFilter: { range: filter, columns: [], hiddenRows: [] }
  }] });
  /** @param name - Native command. @param target - Command range. @param params - Registry parameters. @returns Its receipt. */
  async function edit(name: string, target: typeof body, params: unknown) {
    return book.commit(book.prepare({ operationId: String(book.revision) + name, baseRevision: book.revision,
      commands: [{ name, target, params }] }).id);
  }
  /** @returns Current order labels with their initial values. */
  function orders() { return book.readRange(parseWorkbookRange(sheetId, "A2:A6")).cells.map(({ result }) => result); }
  try {
    const original = orders();
    const keys = [{ column: "A", direction: "asc" }];
    const saved = await edit("sortRows", filter, { header: true, keys });
    expect(saved).toMatchObject({ changedCells: 0, revision: 1, sortChanges: [
      { sheetId, before: null, after: { filter: { range: body, keys } } }
    ] });
    expect(orders()).toEqual(original);
    expect(book.directory().sheets[0]?.sorts?.filter).toEqual({ range: body, keys });
    await edit("setCells", parseWorkbookRange(sheetId, "A6"), { value: "0001" });
    const amended = orders();
    await expect(edit("reapplyWorksheetSort", filter, { scope: "filter" })).rejects.toMatchObject({ code: "invalid-input" });
    expect(await edit("reapplyWorksheetSort", body, { scope: "filter" })).toMatchObject({ sortedRanges: [body] });
    expect(orders()).toEqual([amended[4], ...amended.slice(0, 4)]);
    await book.undo("undo-reapply");
    expect(orders()).toEqual(amended);
    expect(book.snapshot().sheets[0]?.sorts?.filter).toEqual({ range: body, keys });
    await edit("removeWorksheetFilter", filter, {});
    expect(book.snapshot().sheets[0]?.sorts).toBeUndefined();
    await book.undo("undo-filter-removal");
    expect(book.snapshot().sheets[0]?.sorts?.filter).toEqual({ range: body, keys });
  } finally { await book.close(); }
});

it("ranks a custom sequence before ordinary values and applies stroke order to ties", async () => {
  const rows = [
    ["Reference", "Priority", "Name"],
    ["later-1", "later", "丁"], ["now-8", "NOW", "陈"], ["amount", 12, "丁"],
    ["now-4", "now", "王"], ["blank", "", "丁"], ["code", "0012", "丁"],
    ["hidden", "now", "丁"], ["other", "Other", "丁"], ["later-2", "later", "丁"]
  ];
  const workbook = await openWorkbook({ ...seed, structuredTables: [], sheets: [{ id: sheetId, name: "Tasks",
    cells: rows.flatMap((values, row) => values.map((value, column) => ({ row, column, input: { kind: "value", value } }))),
    dimensions: { rows: [{ first: 7, last: 7, hidden: true }], columns: [] }
  }] });
  const target = parseWorkbookRange(sheetId, "A1:C10");
  const body = parseWorkbookRange(sheetId, "A2:C10");
  const keys = [{ column: "B", direction: "asc", customList: ["now", "later", "0012"] }, { column: "C", direction: "asc" }];
  /** @returns References in their physical worksheet order. */
  function references() {
    return workbook.readRange(parseWorkbookRange(sheetId, "A2:A10")).cells.map(({ input }) => input?.kind === "value" ? input.value : null);
  }
  /** @param sequence - Custom values for the first key. @param direction - Direction in which to apply the sequence.
   * @returns Updated sort receipt. */
  async function sort(sequence: string[], direction: "asc" | "desc" = "asc") {
    return workbook.commit(workbook.prepare({ operationId: `sequence-${workbook.revision}`, baseRevision: workbook.revision,
      commands: [{ name: "sortRows", target, params: { header: true, sortMethod: "stroke", keys: [{ column: "B", direction, customList: sequence }, keys[1]] } }]
    }).id);
  }
  try {
    const original = references();
    await sort(keys[0]!.customList!);
    expect(references()).toEqual(["now-4", "now-8", "later-1", "later-2", "code", "amount", "hidden", "other", "blank"]);
    expect(workbook.directory().sheets[0]?.sorts?.worksheet).toEqual({ range: body, keys, sortMethod: "stroke" });
    const amended = [...keys[0]!.customList!, "missing"];
    const edit = await sort(amended);
    expect(edit).toMatchObject({ changedCells: 0, sortChanges: [{ after: { worksheet: { keys: [{ customList: amended }, keys[1]] } } }] });
    await workbook.undo("undo-sequence-change");
    expect(workbook.directory().sheets[0]?.sorts?.worksheet?.keys).toEqual(keys);
    await sort(keys[0]!.customList!, "desc");
    expect(references()).toEqual(["code", "later-1", "later-2", "now-4", "now-8", "other", "hidden", "amount", "blank"]);
    await workbook.undo("undo-reverse-sequence");
    await workbook.undo("undo-stroke-sort");
    expect(references()).toEqual(original);
    expect(workbook.directory().sheets[0]?.sorts).toBeUndefined();
  } finally { await workbook.close(); }
});
