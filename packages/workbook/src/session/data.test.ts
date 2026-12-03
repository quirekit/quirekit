import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookColumns, workbookDateSerial, type WorkbookSnapshot } from "../index";

const target = parseWorkbookRange("orders", "A1:C6");
const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "ledger", name: "Ledger", sheets: [
    { id: "orders", name: "Orders", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "订单号" } },
      { row: 1, column: 0, input: { kind: "value", value: "P-01" } },
      { row: 2, column: 0, input: { kind: "value", value: "P-02" } },
      { row: 4, column: 2, input: { kind: "value", value: 3 } }
    ] }
  ]
};

it("finds the adjacent data in the active region without including disconnected data", async () => {
  const workbook = await openWorkbook(seed);
  try {
    expect(workbook.dataRegion({ sheetId: "orders", row: 1, column: 0 })).toEqual(parseWorkbookRange("orders", "A1:A3"));
  } finally { await workbook.close(); }
});

it("requires write authority outside the selected columns because filtering hides complete rows", async () => {
  let allowVisibility = false;
  const workbook = await openWorkbook(seed, {
    authorizeWrite: ranges => allowVisibility || ranges.every(range => range.endColumn < workbookColumns - 1)
  });
  const request = { operationId: "filter", baseRevision: 0, commands: [
    { name: "setWorksheetFilter", target, params: { columns: [{ column: "A", rule: { kind: "custom", join: "all",
      conditions: [{ operator: "eq", value: "P-*" }, { operator: "ne", value: "*02" }] } }] } }
  ] };
  try {
    expect(() => workbook.prepare(request)).toThrow(/permission/iu);
    allowVisibility = true;
    const preview = workbook.prepare(request);
    expect(preview).toMatchObject({ changedCells: 0, filterEffects: [{ after: { hiddenRows: 4 } }] });
    allowVisibility = false;
    await expect(workbook.commit(preview.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.autoFilter("orders")).toBeNull();
    allowVisibility = true;
    await workbook.commit(preview.id);
    expect(workbook.autoFilter("orders")?.hiddenRows).toEqual([2, 3, 4, 5]);
    await workbook.undo("filter-undo");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
  } finally { await workbook.close(); }
});

it("extends a following filter and its saved sort without hiding newly appended rows", async () => {
  const initial = parseWorkbookRange("orders", "A1:A3");
  const throughFive = parseWorkbookRange("orders", "A1:A5");
  const throughNine = parseWorkbookRange("orders", "A1:A9");
  let allowVisibility = true;
  const book = await openWorkbook(seed, {
    authorizeWrite: ranges => allowVisibility || ranges.every(range => range.endColumn < workbookColumns - 1)
  });
  /** @param name - Published command. @param range - Checked range. @param params - Its parameters. @returns The resulting receipt. */
  async function edit(name: string, range: typeof initial, params: unknown) {
    return book.commit(book.prepare({ operationId: `${name}-${book.revision}`, baseRevision: book.revision,
      commands: [{ name, target: range, params }] }).id);
  }
  try {
    await edit("setWorksheetFilter", initial, { columns: [{ column: "A", rule: { kind: "values", values: ["P-01"], blanks: false } }] });
    await edit("setWorksheetFilterFollow", initial, { followUsedRows: true });
    expect(book.autoFilter("orders")).toMatchObject({ range: throughFive, followUsedRows: true, hiddenRows: [2] });
    const keys = [{ column: "A", direction: "asc" }];
    await edit("sortRows", { ...throughFive, startRow: 1 }, { header: false, scope: "filter", keys });

    allowVisibility = false;
    await edit("setCells", parseWorkbookRange("orders", "A9"), { value: "P-03" });
    expect(book.autoFilter("orders")).toMatchObject({ range: throughNine, hiddenRows: [2] });
    expect(book.directory().sheets[0]?.sorts?.filter).toEqual({ range: { ...throughNine, startRow: 1 }, keys });
    await expect(edit("reapplyWorksheetFilter", throughNine, {})).rejects.toMatchObject({ code: "permission-denied" });
    await book.undo("undo-appended-range");
    expect(book.autoFilter("orders")).toMatchObject({ range: throughFive, hiddenRows: [2] });
    await book.redo("redo-appended-range");

    allowVisibility = true;
    await edit("reapplyWorksheetFilter", throughNine, {});
    expect(book.autoFilter("orders")).toMatchObject({ range: throughNine, hiddenRows: [2, 3, 4, 5, 6, 7, 8] });
    await edit("setWorksheetFilterFollow", throughNine, { followUsedRows: false });
    await edit("setCells", parseWorkbookRange("orders", "A12"), { value: "P-04" });
    expect(book.autoFilter("orders")).toMatchObject({ range: throughNine, followUsedRows: false, hiddenRows: [2, 3, 4, 5, 6, 7, 8] });
  } finally { await book.close(); }
});

it("stops a growing ordinary filter before a downstream native table in the same columns", async () => {
  const range = parseWorkbookRange("orders", "A10:B11");
  const book = await openWorkbook({ ...seed, structuredTables: [{ id: "second", name: "Deliveries",
    range, columns: ["Delivery", "Status"], header: true, totals: false, showFilter: true
  }] });
  try {
    const initial = parseWorkbookRange("orders", "A1:B3");
    await book.commit(book.prepare({ operationId: "following-filter-with-native-table", baseRevision: 0,
      commands: [
        { name: "setWorksheetFilter", target: initial, params: { columns: [] } },
        { name: "setWorksheetFilterFollow", target: initial, params: { followUsedRows: true } }
      ] }).id);
    const entry = parseWorkbookRange("orders", "A15");
    await book.commit(book.prepare({ operationId: "append-below-native-table", baseRevision: 1,
      commands: [{ name: "setCells", target: entry, params: { value: "New record" } }] }).id);
    expect(book.autoFilter("orders")).toMatchObject({ range: parseWorkbookRange("orders", "A1:B9"), followUsedRows: true });
    expect(book.structuredTableLayouts("orders")[0]?.range).toEqual(range);
    await book.undo("undo-below-native-table");
    expect(book.autoFilter("orders")?.range).toEqual(parseWorkbookRange("orders", "A1:B5"));
  } finally { await book.close(); }
});

it("matches calendar groups only on formatted dates and ranks against the original numeric column", async () => {
  const range = parseWorkbookRange("orders", "A1:C7");
  const january = workbookDateSerial(2026, 1, 15, "1904");
  const rows = [
    [january, "北", 80], [january + 0.75, "北", 80], [january, "北", 100],
    [january + 31, "南", 900], [january, "北", "1000"], [null, "北", 10]
  ];
  const workbook = await openWorkbook({ ...seed, dateSystem: "1904", sheets: [{
    id: "orders", name: "Orders", cells: rows.flatMap((values, index) => values.flatMap((value, column) =>
      value === null ? [] : [{ row: index + 1, column, input: { kind: "value" as const, value } }])),
    formats: [1, 2, 4, 5].map(row => ({ row, column: 0, format: { numberFormat: "yyyy-mm-dd hh:mm" } }))
  }] });
  try {
    const apply = workbook.prepare({ operationId: "rank-by-date", baseRevision: 0, commands: [
      { name: "setWorksheetFilter", target: range, params: { columns: [
        { column: "A", rule: { kind: "values", values: [], blanks: false, dates: ["2026-01"] } },
        { column: "B", rule: { kind: "values", values: ["北"], blanks: false } },
        { column: "C", rule: { kind: "rank", order: "top", unit: "percent", count: 50 } }
      ] } }
    ] });
    await workbook.commit(apply.id);
    expect(workbook.autoFilter("orders")).toMatchObject({ hiddenRows: [3, 4, 5, 6], columns: [{}, {}, { cutoff: 80 }] });
    await workbook.undo("undo-rank-by-date");
    expect(workbook.autoFilter("orders")).toBeNull();
    await workbook.redo("redo-rank-by-date");
    expect(workbook.autoFilter("orders")?.hiddenRows).toEqual([3, 4, 5, 6]);
  } finally { await workbook.close(); }
});

it("applies Sunday-based date presets and retains the applied window until reapplication", async () => {
  const range = parseWorkbookRange("orders", "A1:B8");
  const sunday = workbookDateSerial(2026, 11, 29, "1904");
  const rows = [
    ["账期", "地区"], [sunday, "东"], [sunday + 1.75, "东"], [sunday + 6, "东"], [sunday + 7, "东"],
    [sunday + 1, "东"], ["2026-11-30", "东"], [sunday, "西"]
  ];
  const workbook = await openWorkbook({ ...seed, dateSystem: "1904", sheets: [{
    id: "orders", name: "Orders", cells: rows.flatMap((values, row) => values.map((value, column) => ({
      row, column, input: { kind: "value", value }
    }))),
    formats: [1, 2, 3, 4, 7].map(row => ({ row, column: 0, format: { numberFormat: "yyyy-mm-dd hh:mm" } }))
  }] });
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date(2026, 10, 30, 12));
    const rule = { kind: "relativeDate", preset: "thisWeek" };
    const first = workbook.prepare({ operationId: "current-week", baseRevision: 0, commands: [{
      name: "setWorksheetFilter", target: range, params: { columns: [
        { column: "A", rule }, { column: "B", rule: { kind: "values", values: ["东"], blanks: false } }
      ] }
    }] });
    vi.setSystemTime(new Date(2026, 11, 7, 12));
    await workbook.commit(first.id);
    expect(workbook.autoFilter("orders")).toMatchObject({
      columns: [{ rule, dateWindow: { start: sunday, end: sunday + 7 } }, {}], hiddenRows: [4, 5, 6, 7]
    });
    const next = workbook.prepare({ operationId: "new-week", baseRevision: 1,
      commands: [{ name: "reapplyWorksheetFilter", target: range, params: {} }] });
    await workbook.commit(next.id);
    expect(workbook.autoFilter("orders")).toMatchObject({
      columns: [{ rule, dateWindow: { start: sunday + 7, end: sunday + 14 } }, {}], hiddenRows: [1, 2, 3, 5, 6, 7]
    });
    await workbook.undo("undo-new-week");
    expect(workbook.autoFilter("orders")).toMatchObject({
      columns: [{ rule, dateWindow: { start: sunday, end: sunday + 7 } }, {}], hiddenRows: [4, 5, 6, 7]
    });
  } finally { vi.useRealTimers(); await workbook.close(); }
});

it("filters rows by inherited or edited cell colors, preserving criteria and visibility on undo", async () => {
  let writable = true;
  const range = parseWorkbookRange("orders", "A1:B5");
  const color = { kind: "color", source: "fill", color: "#ffffff" };
  const workbook = await openWorkbook({
    ...seed, sheets: [{ id: "orders", name: "Orders", cells: [
      { row: 1, column: 0, input: { kind: "formula", formula: "=1+1" } },
      { row: 1, column: 1, input: { kind: "value", value: "保留" } },
      { row: 2, column: 1, input: { kind: "value", value: "保留" } },
      { row: 3, column: 1, input: { kind: "value", value: "保留" } },
      { row: 4, column: 1, input: { kind: "value", value: "隐藏" } }
    ] }]
  }, { authorizeWrite: () => writable, appearance: {
    styles: [{}, { background: "#FFFFFF" }, { color: "#009455" }],
    sheets: new Map([["orders", { showGridlines: true, rows: new Map([[1, { style: 1 }]]), columns: [],
      cellStyles: { 3: { 0: 2 } }, merges: [] }]])
  } });
  try {
    const edit = workbook.prepare({ operationId: "apply-color", baseRevision: 0, commands: [
      { name: "setCellFormat", target: parseWorkbookRange("orders", "A5"), params: { background: "#FFFFFF" } },
      { name: "setWorksheetFilter", target: range, params: { columns: [
        { column: "A", rule: color }, { column: "B", rule: { kind: "values", values: ["保留"], blanks: false } }
      ] } }
    ] });
    writable = false;
    await expect(workbook.commit(edit.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.autoFilter("orders")).toBeNull();
    writable = true;
    await workbook.commit(edit.id);
    expect(workbook.autoFilter("orders")).toMatchObject({ hiddenRows: [2, 3, 4],
      columns: [{ rule: { kind: "color", source: "fill", color: "#FFFFFF" } }, {}] });
    const font = workbook.prepare({ operationId: "font-filter", baseRevision: 1, commands: [
      { name: "setWorksheetFilter", target: range, params: { columns: [
        { column: "A", rule: { kind: "color", source: "font", color: "#009455" } }
      ] } }
    ] });
    await workbook.commit(font.id);
    expect(workbook.autoFilter("orders")?.hiddenRows).toEqual([1, 2, 4]);
    await workbook.undo("undo-font");
    expect(workbook.autoFilter("orders")?.hiddenRows).toEqual([2, 3, 4]);
    await workbook.undo("undo-color");
    expect(workbook.autoFilter("orders")).toBeNull();
    expect(workbook.readFormat({ sheetId: "orders", row: 4, column: 0 }).background).toBeUndefined();
  } finally { await workbook.close(); }
});

it("includes unfilled table cells and selected fill colors without matching white or unrepresented fills", async () => {
  const sheetId = "orders";
  const id = "order-table";
  const range = parseWorkbookRange(sheetId, "A1:C6");
  const body = parseWorkbookRange(sheetId, "A2:A6");
  const rows = [["订单", "地区", "金额"], ["A", "华东", 1], ["B", "华东", 2], ["C", "华东", 3], ["D", "华东", 4], ["E", "华南", 5]];
  const workbook = await openWorkbook({ ...seed, structuredTables: [{
    id, name: "OrderTable", range, columns: ["订单", "地区", "金额"], header: true, totals: false, showFilter: true
  }], sheets: [{
    id: sheetId, name: "Orders", cells: rows.flatMap((values, row) => values.map((value, column) => ({
      row, column, input: { kind: "value", value }
    }))), formats: [
      { row: 2, column: 0, format: { background: "#F5B942" } },
      { row: 3, column: 0, format: { background: "#FFFFFF" } }
    ]
  }] }, { appearance: {
    styles: [{}, {}], unresolvedFillStyles: new Set([1]), sheets: new Map([[sheetId, {
      showGridlines: true, rows: new Map(), columns: [], cellStyles: { 4: { 0: 1 } }, merges: []
    }]])
  } });
  try {
    expect(workbook.filterColorChoices(body, "fill")).toEqual([
      { color: null, count: 2 }, { color: "#F5B942", count: 1 }, { color: "#FFFFFF", count: 1 }
    ]);
    expect(workbook.previewFilter(range, [{ column: 0, rule: { kind: "color", source: "fill", color: null } }]).hiddenRows)
      .toEqual([2, 3, 4]);
    const preview = workbook.prepare({ operationId: "filter-selected-colors", baseRevision: 0, commands: [{
      name: "setStructuredTableFilter", target: range, params: { id, columns: [
        { column: "A", rule: { kind: "color", source: "fill", colors: ["#f5b942", null, "#F5B942"] } },
        { column: "B", rule: { kind: "values", values: ["华东"], blanks: false } }
      ] }
    }] });
    const read = () => workbook.structuredTableAt({ sheetId, row: 1, column: 0 })?.filter?.value;
    expect(read()?.columns).toEqual([]);
    await workbook.commit(preview.id);
    expect(read()).toMatchObject({ hiddenRows: [3, 4, 5],
      columns: [{ rule: { kind: "color", source: "fill", colors: [null, "#F5B942"] } }, {}] });
    await workbook.undo("undo-selected-colors");
    expect(read()?.hiddenRows).toEqual([]);
    await workbook.redo("redo-selected-colors");
    expect(read()?.hiddenRows).toEqual([3, 4, 5]);
  } finally { await workbook.close(); }
});
