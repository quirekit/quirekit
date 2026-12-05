import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookDateSerial, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot } from "../index";

const initial: WorkbookSnapshot = {
  version: 1, id: "orders-with-pivot", revision: 0, name: "订单与回款",
  sheets: [
    { id: "orders", name: "订单", cells: [
      ["地区", "状态", "应收"], ["华东", "部分回款", 250], ["华南", "已结清", 1000], ["华东", "已结清", 120]
    ].flatMap((record, row) => record.map((value, column) => ({ row, column, input: { kind: "value" as const, value } }))) },
    { id: "report", name: "汇总", cells: [] }
  ]
};
const id = "00000000-0000-4000-8000-000000000032";
const put = {
  name: "setPivotTable", target: parseWorkbookRange("report", "A1"),
  params: { id, name: "地区回款透视", source: { sheetId: "orders", range: "A1:C4" },
    rowFields: [0], columnFields: [1], values: [{ field: 2, aggregate: "sum" }], filters: [] }
} satisfies WorkbookCommandCall;
const refresh: WorkbookCommandCall = { name: "refreshPivotTable", target: put.target, params: { id } };
const linkedId = "00000000-0000-4000-8000-000000000033";
const slicerId = "00000000-0000-4000-8000-000000000034";
const viewId = "00000000-0000-4000-8000-000000000035";

/** @param workbook - Live workbook. @param command - One ordinary transaction command.
 * @returns Receipt after calculation and authorization. */
function edit(workbook: WorkbookSession, command: WorkbookCommandCall) {
  return workbook.commit(workbook.prepare({ baseRevision: workbook.revision,
    operationId: command.name + workbook.revision, commands: [command] }).id);
}

/** @param sheetId - Owner. @param address - Destination. @param value - Literal author input. @returns A cell change. */
function write(sheetId: string, address: string, value: string | number): WorkbookCommandCall {
  return { name: "setCells", target: parseWorkbookRange(sheetId, address),
    params: { cells: [[{ kind: "value", value }]] } };
}

it("filters and refreshes every connected PivotTable in one authorized revision", async () => {
  let allowSecondReport = true;
  const workbook = await openWorkbook(initial, { authorizeWrite: ranges => allowSecondReport
    || ranges.every(range => range.sheetId !== "report" || range.startColumn < 5) });
  const slicer = { name: "setPivotSlicer", target: parseWorkbookRange("report", "J1:M13"),
    params: { id, slicerId, viewId, field: 1, reports: [linkedId] } } satisfies WorkbookCommandCall;
  const filter = { name: "setPivotFieldSettings", target: put.target,
    params: { id, field: 1, filter: { kind: "members", mode: "include", items: ["部分回款"] } } } satisfies WorkbookCommandCall;
  /** @returns Grand totals from the two report layouts. */
  function totals() {
    return workbook.pivotTables().map(({ output }) =>
      workbook.readCell({ sheetId: output.sheetId, row: output.endRow, column: output.endColumn }).result);
  }
  try {
    await edit(workbook, put);
    await edit(workbook, { ...put, target: parseWorkbookRange("report", "F1"),
      params: { ...put.params, id: linkedId, name: "按地区合计", columnFields: [] } });
    expect(() => edit(workbook, { ...slicer, params: { ...slicer.params, position: { from: { cell: "J1" }, to: { cell: "M13" } } } }))
      .toThrow(expect.objectContaining({ code: "invalid-input" }));
    await edit(workbook, slicer);
    expect(workbook.directory().pivotTables?.[0]?.slicers?.[0]).toMatchObject({ id: slicerId, reports: [id, linkedId], views: [{ id: viewId }] });
    const pending = workbook.prepare({ baseRevision: workbook.revision, operationId: "connected-filter", commands: [filter] });
    allowSecondReport = false;
    await expect(workbook.commit(pending.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(totals().map(result => result.status === "value" && result.value)).toEqual([1370, 1370]);
    allowSecondReport = true;
    await edit(workbook, filter);
    expect(totals().map(result => result.status === "value" && result.value)).toEqual([250, 250]);
    await workbook.undo("undo-linked-filter");
    expect(totals().map(result => result.status === "value" && result.value)).toEqual([1370, 1370]);
    await workbook.redo("redo-linked-filter");
    await edit(workbook, write("orders", "C2", 300));
    await edit(workbook, refresh);
    expect(totals().map(result => result.status === "value" && result.value)).toEqual([300, 300]);
    await edit(workbook, { name: "deletePivotTable", target: put.target, params: { id } });
    expect(workbook.pivotTables()[0]?.slicers?.[0]).toMatchObject({ id: slicerId, reports: [linkedId] });
    expect(totals().map(result => result.status === "value" && result.value)).toEqual([300]);
  } finally { await workbook.close(); }
});

it("publishes a typed cache with its result, protects the output, and refreshes and undoes one revision", async () => {
  let canReadSource = false;
  const workbook = await openWorkbook(initial, { authorizeWrite: ranges => canReadSource || ranges.every(range => range.sheetId !== "orders") });
  const result = { sheetId: "report", row: 4, column: 3 };
  try {
    expect(() => edit(workbook, put)).toThrow(expect.objectContaining({ code: "permission-denied" }));
    canReadSource = true;
    const created = await edit(workbook, put);
    expect(created.pivotChanges?.[0]?.after).toMatchObject({ id, output: parseWorkbookRange("report", "A1:D5") });
    expect(workbook.readCell(result).result).toEqual({ status: "value", value: 1370 });
    expect(workbook.directory().pivotTables?.[0]).toMatchObject({ id, fields: ["地区", "状态", "应收"], records: 3 });
    expect(() => edit(workbook, write("report", "D5", 0))).toThrow(expect.objectContaining({ code: "permission-denied" }));
    await edit(workbook, write("orders", "C2", 350));
    expect(workbook.readCell(result).result).toEqual({ status: "value", value: 1370 });
    const pending = workbook.prepare({ baseRevision: workbook.revision, operationId: "permission-changed", commands: [refresh] });
    canReadSource = false;
    await expect(workbook.commit(pending.id)).rejects.toMatchObject({ code: "permission-denied" });
    canReadSource = true;
    await edit(workbook, refresh);
    expect(workbook.readCell(result).result).toEqual({ status: "value", value: 1470 });
    await workbook.undo("undo-refresh");
    expect(workbook.readCell(result).result).toEqual({ status: "value", value: 1370 });
    expect(workbook.pivotTables()[0]?.cache.records[0]?.[2]).toBe(250);
    expect(workbook.readCell({ sheetId: "orders", row: 1, column: 2 }).result).toEqual({ status: "value", value: 350 });
  } finally { await workbook.close(); }
});

it("rejects an expanding refresh over another input and keeps the previous output and cache", async () => {
  const workbook = await openWorkbook(initial);
  try {
    await edit(workbook, put);
    await edit(workbook, write("report", "A6", "工程说明"));
    await edit(workbook, write("orders", "A4", "华北"));
    const revision = workbook.revision;
    expect(() => edit(workbook, refresh)).toThrow(expect.objectContaining({ code: "invalid-input" }));
    expect(workbook.revision).toBe(revision);
    expect(workbook.pivotTables()[0]?.output).toEqual(parseWorkbookRange("report", "A1:D5"));
    expect(workbook.readCell({ sheetId: "report", row: 5, column: 0 }).result).toEqual({ status: "value", value: "工程说明" });
    expect(() => edit(workbook, { name: "deleteRows", target: parseWorkbookRange("report", "A2"), params: {} }))
      .toThrow(expect.objectContaining({ code: "command-unavailable" }));
    await edit(workbook, { name: "deletePivotTable", target: put.target, params: { id } });
    expect(workbook.pivotTables()).toEqual([]);
    await workbook.undo("restore-pivot");
    expect(workbook.pivotTables()[0]?.id).toBe(id);
    expect(workbook.readCell({ sheetId: "report", row: 4, column: 3 }).result).toEqual({ status: "value", value: 1370 });
  } finally { await workbook.close(); }
});

it("extracts cached detail rows from a single value or total into a native table that can be undone", async () => {
  let allowDetailSheet = true;
  const workbook = await openWorkbook(initial, { authorizeWrite: ranges => allowDetailSheet
    || ranges.every(range => range.sheetId === "orders" || range.sheetId === "report") });
  /** @param a1 - Exact result cell. @returns The same drill-through command used by the workspace. */
  const details = (a1: string): WorkbookCommandCall => ({ name: "showPivotDetails", target: parseWorkbookRange("report", a1), params: { id } });
  try {
    await edit(workbook, put);
    await edit(workbook, write("orders", "C2", 350));
    expect(() => edit(workbook, details("B2"))).toThrow(expect.objectContaining({ code: "invalid-input" }));
    expect(() => edit(workbook, details("B4"))).toThrow(expect.objectContaining({ code: "invalid-input" }));
    const candidate = workbook.prepare({ baseRevision: workbook.revision, operationId: "prepare-detail", commands: [details("B3")] });
    expect(candidate.tableAssemblyEffects?.[0]).toMatchObject({ kind: "showPivotDetails", dataRows: 1 });
    expect(workbook.worksheets()).toHaveLength(2);
    allowDetailSheet = false;
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.worksheets()).toHaveLength(2);
    allowDetailSheet = true;
    const receipt = await workbook.commit(candidate.id);
    const sheet = workbook.worksheets()[2]!;
    expect(sheet.name).toBe("透视明细");
    expect(receipt.structuredTableChanges?.[0]?.after).toMatchObject({ range: parseWorkbookRange(sheet.id, "A1:C2"), showFilter: true });
    expect(workbook.readCell({ sheetId: sheet.id, row: 1, column: 2 }).input).toEqual({ kind: "value", value: 250 });
    await workbook.undo("undo-detail");
    expect(workbook.worksheets()).toHaveLength(2);
    expect(workbook.snapshot().structuredTables ?? []).toEqual([]);
    await edit(workbook, refresh);
    const total = await edit(workbook, details("D5"));
    expect(total.tableAssemblyEffects?.[0]).toMatchObject({ dataRows: 3 });
    expect(workbook.readCell({ sheetId: workbook.worksheets()[2]!.id, row: 1, column: 2 }).input).toEqual({ kind: "value", value: 350 });
  } finally { await workbook.close(); }
});

it("retains a disabled detail option through a layout edit and refresh", async () => {
  const workbook = await openWorkbook(initial);
  const detail = { name: "showPivotDetails", target: parseWorkbookRange("report", "B3"), params: { id } };
  try {
    await edit(workbook, { ...put, params: { ...put.params, showDetails: false } });
    await edit(workbook, { ...put, params: { ...put.params, name: "应收分布" } });
    await edit(workbook, refresh);
    expect(workbook.pivotTables()[0]?.showDetails).toBe(false);
    expect(() => edit(workbook, detail)).toThrow(expect.objectContaining({ code: "command-unavailable" }));
    await edit(workbook, { ...put, params: { ...put.params, showDetails: true } });
    expect((await edit(workbook, detail)).tableAssemblyEffects?.[0]?.dataRows).toBe(1);
  } finally { await workbook.close(); }
});

it("authorizes the expanded subtotal footprint and preserves the setting on unrelated edits", async () => {
  let protectTotals = false;
  const workbook = await openWorkbook(initial, { authorizeWrite: ranges =>
    !protectTotals || ranges.every(range => range.sheetId !== "report" || range.endRow < 5) });
  const layout = { ...put.params, rowFields: [0, 1], columnFields: [] };
  const subtotal = { ...put, params: { ...layout, subtotals: [{ field: 0, aggregate: "average" }] } };
  const small = parseWorkbookRange("report", "A1:C5");
  const expanded = parseWorkbookRange("report", "A1:C7");
  const east = { sheetId: "report", row: 3, column: 2 };
  try {
    await edit(workbook, { ...put, params: layout });
    await edit(workbook, write("report", "A6", "备注"));
    expect(() => edit(workbook, subtotal)).toThrow(expect.objectContaining({ code: "invalid-input" }));
    await workbook.undo("remove-note");
    const prepared = workbook.prepare({ baseRevision: workbook.revision, operationId: "enable-subtotals", commands: [subtotal] });
    protectTotals = true;
    await expect(workbook.commit(prepared.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.pivotTables()[0]?.output).toEqual(small);

    protectTotals = false;
    await workbook.commit(prepared.id);
    expect(workbook.pivotTables()[0]?.output).toEqual(expanded);
    expect(workbook.readCell(east).result).toEqual({ status: "value", value: 185 });
    await edit(workbook, { ...put, params: { ...layout, name: "重新命名的透视表" } });
    expect(workbook.pivotTables()[0]?.subtotals).toEqual(subtotal.params.subtotals);
    await edit(workbook, { ...put, params: { ...layout, subtotals: [] } });
    expect(workbook.pivotTables()[0]?.output).toEqual(small);
    await workbook.undo("undo-subtotal-removal");
    expect(workbook.pivotTables()[0]?.output).toEqual(expanded);
    expect(workbook.readCell(east).result).toEqual({ status: "value", value: 185 });
  } finally { await workbook.close(); }
});

it.each(["1900", "1904"] as const)("groups real dates in calendar order, with the %s epoch and typed source records", async dateSystem => {
  const records = [[2026, 11, 9, 80], [2025, 11, 3, 70], [2026, 1, 6, 100], [2025, 11, 28, 40], [2026, 11, 27, 20]] as const;
  const rows = [["日期", "金额"], ...records.map(([year, month, day, amount]) => [workbookDateSerial(year, month, day, dateSystem), amount])];
  const workbook = await openWorkbook({ ...initial, dateSystem, sheets: [{ id: "orders", name: "订单",
    cells: rows.flatMap((row, index) => row.map((value, column) => ({ row: index, column, input: { kind: "value", value } }))),
    formats: records.map((_, index) => ({ row: index + 1, column: 0, format: { numberFormat: "yyyy-mm-dd" } }))
  }, initial.sheets[1]!] });
  const base = { ...put.params, source: { sheetId: "orders", range: "A1:B6" }, columnFields: [], values: [{ field: 1, aggregate: "sum" }] };
  /** @param address - Result coordinate. @returns Displayed value from the generated report. */
  const result = (address: string) => workbook.readRange(parseWorkbookRange("report", address)).cells[0]?.result;
  try {
    expect(workbook.readPivotSource(parseWorkbookRange("orders", "A1:B6"))).toMatchObject({ dateFields: [0], dateSystem });
    await edit(workbook, { ...put, params: { ...base, dateGroups: [{ field: 0, units: ["months", "quarters", "years"] }] } });
    expect(workbook.pivotTables()[0]?.dateGroups).toEqual([{ field: 0, units: ["years", "quarters", "months"] }]);
    expect(result("A2")).toEqual({ status: "value", value: "2025年" });
    expect(result("D2")).toEqual({ status: "value", value: 110 });
    expect(result("D4")).toEqual({ status: "value", value: 100 });
    const detail = await edit(workbook, { name: "showPivotDetails", target: parseWorkbookRange("report", "D2"), params: { id } });
    const detailId = detail.tableAssemblyEffects![0]!.targets[0]!.sheetId;
    expect(detail.tableAssemblyEffects?.[0]?.dataRows).toBe(2);
    expect(workbook.readCell({ sheetId: detailId, row: 1, column: 1 }).input).toEqual({ kind: "value", value: 70 });
    expect(workbook.readFormat({ sheetId: detailId, row: 1, column: 0 }).numberFormat).toBe("yyyy-mm-dd");
    await workbook.undo("undo-date-details");
    await edit(workbook, write("orders", "B2", 110));
    expect(result("D4")).toEqual({ status: "value", value: 100 });
    await edit(workbook, refresh);
    expect(result("D4")).toEqual({ status: "value", value: 130 });
    await workbook.undo("undo-calendar-refresh");
    expect(result("D4")).toEqual({ status: "value", value: 100 });
    await edit(workbook, { ...put, params: { ...base, dateGroups: [{ field: 0, units: ["months"], start: "2026-01-01", end: "2026-01-31" }] } });
    expect(result("A2")).toEqual({ status: "value", value: "<2026-01-01" });
    expect(result("A4")).toEqual({ status: "value", value: ">2026-01-31" });
    expect(result("B3")).toEqual({ status: "value", value: 100 });
    expect(() => edit(workbook, { ...put, params: { ...base, rowFields: [1], dateGroups: [{ field: 1, units: ["years"] }] } }))
      .toThrow(/日期/u);
  } finally { await workbook.close(); }
});

it("folds a parent with the measure aggregation and reopens it atomically", async () => {
  let allowed = true;
  const workbook = await openWorkbook(initial, { authorizeWrite: () => allowed });
  const layout = { ...put.params, rowFields: [0, 1], columnFields: [],
    subtotals: [{ field: 0, aggregate: "average" }], reportLayout: { form: "tabular", repeatLabels: false } };
  const fold = { name: "setPivotItemExpanded", target: put.target,
    params: { id, field: 0, item: "华东", expanded: false } };
  const expand = { ...fold, params: { id, field: 0, expanded: true } };
  try {
    await edit(workbook, { ...put, params: layout });
    expect(workbook.pivotTables()[0]?.output).toEqual(parseWorkbookRange("report", "A1:C7"));
    const pending = workbook.prepare({ baseRevision: workbook.revision, operationId: "fold-permission", commands: [fold] });
    allowed = false;
    await expect(workbook.commit(pending.id)).rejects.toMatchObject({ code: "permission-denied" });
    allowed = true;
    await edit(workbook, write("orders", "C2", 350));
    await edit(workbook, fold);
    expect(workbook.pivotTables()[0]).toMatchObject({ output: parseWorkbookRange("report", "A1:C5"),
      collapsedItems: [{ field: 0, items: ["华东"] }] });
    expect(workbook.readCell({ sheetId: "report", row: 1, column: 2 }).result).toMatchObject({ value: 370 });
    expect(workbook.readCell({ sheetId: "report", row: 4, column: 2 }).result).toMatchObject({ value: 1370 });
    const detail = { name: "showPivotDetails", target: parseWorkbookRange("report", "C2"), params: { id } };
    expect((await edit(workbook, detail)).tableAssemblyEffects?.[0]?.dataRows).toBe(2);
    await workbook.undo("undo-fold-detail");
    await workbook.undo("undo-fold");
    expect(workbook.pivotTables()[0]?.collapsedItems).toBeUndefined();
    await workbook.redo("redo-fold");
    expect(workbook.pivotTables()[0]?.collapsedItems).toEqual([{ field: 0, items: ["华东"] }]);
    await edit(workbook, write("report", "A6", "other input"));
    expect(() => edit(workbook, expand)).toThrow(expect.objectContaining({ code: "invalid-input" }));
    expect(workbook.pivotTables()[0]?.output).toEqual(parseWorkbookRange("report", "A1:C5"));
    await workbook.undo("clear-conflict");
    await edit(workbook, expand);
    expect(workbook.pivotTables()[0]?.collapsedItems).toBeUndefined();
    expect(workbook.readCell({ sheetId: "report", row: 3, column: 2 }).result).toMatchObject({ value: 185 });
  } finally { await workbook.close(); }
});

it("authorizes the expanded blank row footprint and keeps omitted presentation settings", async () => {
  let allowExtraRows = true;
  const workbook = await openWorkbook(initial, { authorizeWrite: ranges => allowExtraRows
    || ranges.every(range => range.sheetId !== "report" || range.endRow < 5) });
  const base = { ...put.params, rowFields: [0, 1], columnFields: [] };
  const separate = { ...put, params: { ...base, reportPresentation: { blankRows: true } } };
  const small = parseWorkbookRange("report", "A1:C5");
  const expanded = parseWorkbookRange("report", "A1:C7");
  try {
    await edit(workbook, { ...put, params: base });
    const pending = workbook.prepare({ baseRevision: workbook.revision, operationId: "separator-permission", commands: [separate] });
    allowExtraRows = false;
    await expect(workbook.commit(pending.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.pivotTables()[0]?.output).toEqual(small);
    allowExtraRows = true;
    await edit(workbook, write("report", "A6", "保留备注"));
    expect(() => edit(workbook, separate)).toThrow(expect.objectContaining({ code: "invalid-input" }));
    expect(workbook.pivotTables()[0]?.output).toEqual(small);
    await workbook.undo("clear-separator-collision");
    await edit(workbook, separate);
    const error = { enabled: false, text: "核对" };
    await edit(workbook, { ...put, params: { ...base, reportPresentation: { error } } });
    expect(workbook.pivotTables()[0]).toMatchObject({ output: expanded, reportPresentation: { blankRows: true, error } });
    await workbook.undo("undo-stored-caption");
    await workbook.undo("undo-separators");
    expect(workbook.pivotTables()[0]?.output).toEqual(small);
  } finally { await workbook.close(); }
});

it("keeps measured rules on their summaries through value reordering and clears only a removed summary", async () => {
  let allowSource = true;
  const workbook = await openWorkbook(initial, { authorizeWrite: ranges => allowSource || ranges.every(range => range.sheetId !== "orders") });
  const sum = { field: 2, aggregate: "sum" } as const;
  const average = { field: 2, aggregate: "average" } as const;
  const filter = { kind: "value", measure: 1, operator: "greaterThan", first: 200 } as const;
  const sort = { direction: "asc", measure: 0 } as const;
  try {
    await edit(workbook, { ...put, params: { ...put.params, values: [sum, average] } });
    const command = { name: "setPivotFieldSettings", target: put.target, params: { id, field: 0, filter, sort } } as const;
    const revision = workbook.revision;
    const candidate = workbook.prepare({ operationId: "check-value-filter-permission", baseRevision: revision, commands: [command] });
    allowSource = false;
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(revision);
    allowSource = true;
    await edit(workbook, command);
    await edit(workbook, { ...put, params: { ...put.params, values: [average, sum] } });
    const reordered = [{ field: 0, filter: { ...filter, measure: 0 }, sort: { ...sort, measure: 1 } }];
    expect(workbook.pivotTables()[0]?.fieldSettings).toEqual(reordered);
    await edit(workbook, { ...put, params: { ...put.params, values: [sum, { field: 2, aggregate: "count" }] } });
    expect(workbook.pivotTables()[0]?.fieldSettings).toEqual([{ field: 0, sort }]);
    await workbook.undo("restore-removed-filter-summary");
    expect(workbook.pivotTables()[0]?.fieldSettings).toEqual(reordered);
  } finally { await workbook.close(); }
});

it("publishes unplaced member filters with the existing permission, refresh and undo contracts", async () => {
  let sourceIsWritable = true;
  const workbook = await openWorkbook(initial, { authorizeWrite: ranges => sourceIsWritable || ranges.every(range => range.sheetId !== "orders") });
  const layout = { ...put, params: { ...put.params, columnFields: [] } };
  const filter = { kind: "members", mode: "include", items: ["已结清"] } as const;
  const command = { name: "setPivotFieldSettings", target: put.target, params: { id, field: 1, filter } } as const;
  try {
    await edit(workbook, layout);
    expect(() => edit(workbook, { ...command, params: { id, field: 1, sort: "asc" } }))
      .toThrow(expect.objectContaining({ code: "invalid-input" }));
    const revision = workbook.revision;
    const pending = workbook.prepare({ baseRevision: revision, operationId: "filter-permission-revoked", commands: [command] });
    sourceIsWritable = false;
    await expect(workbook.commit(pending.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(revision);
    sourceIsWritable = true;
    const result = { sheetId: "report", row: 3, column: 1 };
    const applied = await edit(workbook, command);
    expect(applied.pivotChanges?.[0]?.after?.fieldSettings).toEqual([{ field: 1, filter }]);
    expect(workbook.readCell(result).result).toMatchObject({ value: 1120 });
    await workbook.undo("undo-source-filter");
    expect(workbook.readCell(result).result).toMatchObject({ value: 1370 });
    await workbook.redo("redo-source-filter");
    expect(workbook.readCell(result).result).toMatchObject({ value: 1120 });
    await edit(workbook, put);
    expect(workbook.pivotTables()[0]?.fieldSettings).toEqual([{ field: 1, filter }]);
    await edit(workbook, layout);
    expect(workbook.readCell(result).result).toMatchObject({ value: 1120 });
    await edit(workbook, write("orders", "B2", "待审核"));
    await edit(workbook, refresh);
    expect(workbook.readCell(result).result).toMatchObject({ value: 1120 });
    expect(workbook.pivotTables()[0]?.cache.records[0]?.[1]).toBe("待审核");
  } finally { await workbook.close(); }
});
