import { openWorkbook, parseWorkbookRange, readWorkbookChartData, workbookDateSerial,
  type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

/** @param pairs - Typed history in chronological order. @param dateSystem - Workbook calendar.
 * @returns Two-column source with one title row. */
function history(pairs: readonly (readonly [number, number])[], dateSystem: "1900" | "1904" = "1900"): WorkbookSnapshot {
  return { id: "forecast-source", name: "History", version: 1, revision: 0, dateSystem, sheets: [{
    id: "history", name: "历史", cells: [["期次", "实收金额"], ...pairs].flatMap((values, row) =>
      values.map((value, column) => ({ row, column, input: { kind: "value", value } })))
  }] };
}

/** @param workbook - Calculated revision. @param sheetId - Result owner.
 * @param a1 - Single-cell A1 coordinate. @returns Authored and calculated data at that address. */
function cell(workbook: WorkbookSession, sheetId: string, a1: string) {
  const { startRow: row, startColumn: column } = parseWorkbookRange(sheetId, a1);
  return workbook.readCell({ sheetId, row, column });
}

it("recalculates an editable forecast and its chart when source amounts change", async () => {
  const pairs = [100, 115, 120, 143, 150, 162].map((value, index) => [index + 1, value] as const);
  const book = await openWorkbook(history(pairs), { calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("history", "A1:B7");
  const options = { name: "实收预测", timeColumn: "A", valueColumn: "B", periods: 2 };
  try {
    const action = { kind: "createForecastReport", options } as const;
    const preview = book.previewTableAssembly(target, action);
    expect(preview).toMatchObject({ kind: action.kind, dataRows: 6, outputs: [{ forecast: { points: [
      { row: 7, time: 7, label: "7", value: expect.closeTo(175.4666666667, 8) },
      { row: 8, time: 8, label: "8", value: expect.closeTo(187.980952381, 8) }
    ] } }] });
    const candidate = book.prepare({ operationId: "predict", baseRevision: 0,
      commands: [{ name: action.kind, target, params: options }] });
    expect(book.worksheets()).toHaveLength(1);
    expect(candidate.chartChanges).toHaveLength(1);
    await book.commit(candidate.id);
    const id = book.worksheets().find(sheet => sheet.name === "实收预测")!.id;
    expect(cell(book, id, "C8")).toMatchObject({
      input: { kind: "formula", formula: "=FORECAST(A8,$B$2:$B$7,$A$2:$A$7)" },
      result: { status: "value", value: expect.closeTo(175.4666666667, 8) }
    });
    expect(book.readFormat({ sheetId: id, row: 7, column: 2 })).toMatchObject({ shrinkToFit: true, numberFormat: expect.stringContaining("0.00##") });
    expect(cell(book, id, "B13").result).toEqual({ status: "value", value: expect.closeTo(0.9783300469, 8) });
    expect(cell(book, id, "D4").hyperlink).toMatchObject({ target: { kind: "worksheet", range: parseWorkbookRange("history", "A4:B4") } });
    const update = book.prepare({ operationId: "revise-history", baseRevision: 1,
      commands: [{ name: "setCells", target: parseWorkbookRange("history", "B4"), params: { value: 130 } }] });
    await book.commit(update.id);
    expect(cell(book, id, "C8").result).toEqual({ status: "value", value: expect.closeTo(176.1333333333, 8) });
    const data = readWorkbookChartData(book.charts()[0]!, { read: book.readCell });
    expect(data.categories).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(data.series).toMatchObject([
      { values: [100, 115, 130, 143, 150, 162, null, null] },
      { values: [null, null, null, null, null, 162, expect.closeTo(176.1333333333, 8), expect.closeTo(188.3619047619, 8)] }
    ]);
    await book.undo("restore-history");
    await book.undo("remove-forecast");
    expect(book.charts()).toHaveLength(0);
    expect(book.worksheets().map(sheet => sheet.id)).toEqual(["history"]);
  } finally { await book.close(); }
});

it("calculates single-observation prediction bounds around the ordinary linear fit", async () => {
  const pairs = [100, 115, 120, 143, 150, 162].map((value, index) => [index + 1, value] as const);
  const book = await openWorkbook(history(pairs), { calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("history", "A1:B7");
  const options = { timeColumn: "A", valueColumn: "B", periods: 2, confidenceLevel: 0.95, chart: false } as const;
  try {
    const action = { kind: "createForecastReport", options } as const;
    expect(book.previewTableAssembly(target, action).outputs[0]?.forecast).toMatchObject({
      confidenceLevel: 0.95, bounds: [4, 5], points: [
        { lower: expect.closeTo(160.6890682046, 6), upper: expect.closeTo(190.2442651287, 6) },
        { lower: expect.closeTo(171.4928475811, 6), upper: expect.closeTo(204.4690571808, 6) }
      ]
    });
    const candidate = book.prepare({ operationId: "predict-bounds", baseRevision: 0,
      commands: [{ name: action.kind, target, params: options }] });
    await book.commit(candidate.id);
    const id = book.worksheets()[1]!.id;
    expect(cell(book, id, "B12").input).toEqual({ kind: "formula", formula: "=TINV(1-B11,COUNT($B$2:$B$7)-2)" });
    expect(cell(book, id, "E8").result).toEqual({ status: "value", value: expect.closeTo(160.6890682046, 5) });
    expect(cell(book, id, "F9").result).toEqual({ status: "value", value: expect.closeTo(204.4690571808, 5) });
    expect(book.charts()).toHaveLength(0);
    expect(() => book.previewTableAssembly(parseWorkbookRange("history", "A1:B3"), action)).toThrow(/more historical observations/);
  } finally { await book.close(); }
});

it("recalculates seasonal predictions, bounds, and their chart from the same editable history", async () => {
  const pairs = [100, 121, 81, 97, 128, 151, 112, 133, 162, 177, 139, 161].map((value, index) => [index + 1, value] as const);
  const book = await openWorkbook(history(pairs), { calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("history", "A1:B13");
  const options = { timeColumn: "A", valueColumn: "B", periods: 4, seasonalPeriod: 4, confidenceLevel: 0.95 } as const;
  const action = { kind: "createForecastReport", options } as const;
  try {
    expect(() => book.previewTableAssembly(parseWorkbookRange("history", "A1:B8"), action)).toThrow(/two complete cycles/);
    const forecast = book.previewTableAssembly(target, action).outputs[0]?.forecast;
    expect(forecast).toMatchObject({ seasonalPeriod: 4, points: [
      { time: 13, value: expect.closeTo(190, 8), lower: expect.closeTo(182.1574285873, 6), upper: expect.closeTo(197.8425714127, 6) },
      { time: 14, value: expect.closeTo(209.6666666667, 8) },
      { time: 15, value: expect.closeTo(170.6666666667, 8) },
      { time: 16, value: expect.closeTo(190.3333333333, 8) }
    ] });
    const candidate = book.prepare({ operationId: "seasonal", baseRevision: 0, commands: [{ name: action.kind, target, params: options }] });
    await book.commit(candidate.id);
    const id = book.worksheets()[1]!.id;
    expect(cell(book, id, "B22").result).toEqual({ status: "value", value: expect.closeTo(7.5, 8) });
    expect(cell(book, id, "C14").result).toEqual({ status: "value", value: expect.closeTo(190, 8) });
    expect(cell(book, id, "E14").result).toEqual({ status: "value", value: expect.closeTo(182.1574285873, 5) });

    const revise = book.prepare({ operationId: "change-amount", baseRevision: 1,
      commands: [{ name: "setCells", target: parseWorkbookRange("history", "B4"), params: { value: 89 } }] });
    await book.commit(revise.id);
    const graph = readWorkbookChartData(book.charts()[0]!, { read: book.readCell });
    expect(graph.series.map(series => series.values[12])).toEqual([
      null, expect.closeTo(188, 8), expect.closeTo(177.0417611319, 5), expect.closeTo(198.9582388681, 5)
    ]);

    const breakTimeline = book.prepare({ operationId: "change-cadence", baseRevision: 2,
      commands: [{ name: "setCells", target: parseWorkbookRange("history", "A4"), params: { value: 3.5 } }] });
    await book.commit(breakTimeline.id);
    expect(cell(book, id, "B25").result).toEqual({ status: "value", value: 0 });
    expect(cell(book, id, "C14").result).toMatchObject({ status: "error", code: "#N/A" });
    expect(cell(book, id, "F14").result).toMatchObject({ status: "error", code: "#N/A" });
    expect(() => book.previewTableAssembly(target, action)).toThrow(/consistent interval/);
    await book.undo("restore-cadence");
    await book.undo("restore-amount");
    expect(cell(book, id, "F14").result).toEqual({ status: "value", value: expect.closeTo(197.8425714127, 5) });
    await book.undo("remove-seasonal-report");
    expect(book.charts()).toHaveLength(0);
    expect(book.worksheets().map(sheet => sheet.id)).toEqual(["history"]);
  } finally { await book.close(); }
});

it("keeps a seasonal month-end timeline and its chart categories in an independent 1904 workbook", async () => {
  const days = [29, 31, 30, 31, 30, 31, 31, 30] as const;
  const pairs = days.map((day, index) => [workbookDateSerial(2024, index + 2, day, "1904"), 10 + index + index % 4] as const);
  const source = await openWorkbook(history(pairs, "1904"), { calculation: openUniverWorkbookCalculation });
  try {
    const action = { kind: "createForecastReport", options: {
      timeColumn: "A", valueColumn: "B", periods: 2, cadence: "months", seasonalPeriod: 4, confidenceLevel: 0.95
    } } as const;
    const [copy] = source.tableAssemblyCopies(parseWorkbookRange("history", "A1:B9"), action);
    expect(copy?.dateSystem).toBe("1904");
    const book = await openWorkbook(copy!, { calculation: openUniverWorkbookCalculation });
    try {
      const id = book.worksheets()[0]!.id;
      expect(cell(book, id, "A10")).toMatchObject({
        input: { kind: "formula", formula: "=EOMONTH($A$2,8)" },
        result: { status: "value", value: workbookDateSerial(2024, 10, 31, "1904") }
      });
      expect(cell(book, id, "C11").result).toEqual({ status: "value", value: 20 });
      const graph = readWorkbookChartData(book.charts()[0]!, { read: book.readCell });
      expect(graph.categories.slice(-2)).toEqual(["2024-10-31", "2024-11-30"]);
      expect(graph.series.map(series => series.values.at(-1))).toEqual([null, 20, 20, 20]);
    } finally { await book.close(); }
  } finally { await source.close(); }
});

it.each([[1, 31, 59], [31, 60, 88]])("previews and calculates the calendar month after 1900 serials %d and %d", async (first, last, expected) => {
  const book = await openWorkbook(history([[first, 10], [last, 40]]), { calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("history", "A1:B3");
  const action = { kind: "createForecastReport", options: { timeColumn: "A", valueColumn: "B", cadence: "months", periods: 1, copyFormats: false } } as const;
  try {
    const preview = book.previewTableAssembly(target, action);
    expect(preview.outputs[0]?.forecast?.points[0]?.time).toBe(expected);
    const candidate = book.prepare({ operationId: "historic-calendar", baseRevision: 0,
      commands: [{ name: action.kind, target, params: action.options }] });
    await book.commit(candidate.id);
    const id = book.worksheets()[1]!.id;
    expect(cell(book, id, "A4").result).toEqual({ status: "value", value: expected });
    expect(book.readFormat({ sheetId: id, row: 3, column: 0 })?.numberFormat).toBe("yyyy-mm-dd");
  } finally { await book.close(); }
});

it.each(["1900", "1904"] as const)("continues month-end dates without losing their epoch in a %s workbook", async dateSystem => {
  const december = workbookDateSerial(2023, 12, 31, dateSystem);
  const january = workbookDateSerial(2024, 1, 31, dateSystem);
  const book = await openWorkbook(history([[december, 10], [january, 41]], dateSystem), { calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("history", "A1:B3");
  const action = { kind: "createForecastReport", options: { timeColumn: "A", valueColumn: "B", periods: 2, cadence: "months" } } as const;
  try {
    const copies = book.tableAssemblyCopies(target, action);
    const [copy] = copies;
    expect(copy?.dateSystem).toBe(dateSystem);
    expect(copy?.formulaResults).toContainEqual({ sheetId: copy!.sheets[0]!.id, row: 3, column: 0,
      result: { status: "value", value: workbookDateSerial(2024, 2, 29, dateSystem) } });
    const result = await openWorkbook(copy!, { calculation: openUniverWorkbookCalculation });
    try {
      const id = result.worksheets()[0]!.id;
      expect(cell(result, id, "A5").result).toEqual({ status: "value", value: workbookDateSerial(2024, 3, 31, dateSystem) });
      const graph = readWorkbookChartData(result.charts()[0]!, { read: result.readCell });
      expect(graph.categories).toEqual(["2023-12-31", "2024-01-31", "2024-02-29", "2024-03-31"]);
      expect(graph.series[1]?.values).toEqual([null, 41, 70, 101]);
    } finally { await result.close(); }
  } finally { await book.close(); }
});
