import { openWorkbook, parseWorkbookRange, workbookSavedFormulaRanges, workbookSavedFormulaSource, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const directory = [{ id: "summary", name: "Summary" }, { id: "data", name: "Jan, Feb" }];
const data = [1, 2, 3].flatMap((month, row) => [month, month * 10].map((value, column) =>
  ({ row, column, input: { kind: "value", value } as const })));
const calls = [
  "FORECAST.ETS(4,'Jan, Feb'!B1:B3,'Jan, Feb'!A1:A3,0)",
  "FORECAST.ETS.CONFINT(4,'Jan, Feb'!B1:B3,'Jan, Feb'!A1:A3,0.95)",
  "FORECAST.ETS.SEASONALITY('Jan, Feb'!B1:B3,'Jan, Feb'!A1:A3)",
  "FORECAST.ETS.STAT('Jan, Feb'!B1:B3,'Jan, Feb'!A1:A3,1)"
];
const values = [40, 2.5, 1, 0.25];
const predictions = calls.map((call, row) => {
  const formula = "=_xlfn." + call;
  const ranges = workbookSavedFormulaRanges(formula, "summary", directory)!;
  const source = workbookSavedFormulaSource(formula, ranges, (_, r, c) => data[2 * r + c]!.input.value)!;
  return { row, column: 0, input: { kind: "formula", formula, savedCalculation: { source, result: { status: "value", value: values[row]! } } } as const };
});
const snapshot: WorkbookSnapshot = { version: 1, revision: 0, id: "forecast", name: "Forecast", sheets: [
  { ...directory[0]!, cells: [
    ...predictions, ...["=A1+1", "=A1+A2", "=1/0", "=UNKNOWNNAME+1", "=ISFORMULA(A1)", "=FORMULATEXT(A1)"]
      .map((formula, row) => ({ row, column: 1, input: { kind: "formula", formula } as const }))
  ] },
  { ...directory[1]!, cells: data }
] };

it("keeps native formulas and literal-backed predictions through editing, restoration and isolated recalculation", async () => {
  let writable = false;
  const book = await openWorkbook(snapshot, { calculation: openUniverWorkbookCalculation, isEditable: () => writable });
  const edit = { operationId: "revise", baseRevision: 0, commands: [
    { name: "setCells", target: parseWorkbookRange("data", "B1"), params: { value: 20 } },
    { name: "setCells", target: parseWorkbookRange("data", "B2"), params: { value: 10 } }
  ] } as const;
  /** @param row - Zero-based report row. @param column - Zero-based report column. @returns Published report result. */
  function read(row: number, column = 0) { return book.readCell({ sheetId: "summary", row, column }).result; }
  try {
    expect(values.map((_, row) => read(row))).toEqual(values.map(value => ({ status: "value", value })));
    expect(read(0, 1)).toEqual({ status: "value", value: 41 });
    expect(read(1, 1)).toEqual({ status: "value", value: 42.5 });
    expect(read(2, 1)).toEqual({ status: "error", code: "#DIV/0!" });
    expect(read(3, 1)).toEqual({ status: "error", code: "#NAME?" });
    expect(read(4, 1)).toEqual({ status: "value", value: true });
    expect(read(5, 1)).toEqual({ status: "value", value: predictions[0]!.input.formula });
    expect(() => book.prepare(edit)).toThrow(/write permission/iu);
    writable = true;
    await book.commit(book.prepare(edit).id);
    for (const row of values.keys()) expect(read(row)).toEqual({ status: "error", code: "#N/A" });
    expect(read(0, 1)).toEqual({ status: "error", code: "#N/A" });
    expect(read(2, 1)).toEqual({ status: "error", code: "#DIV/0!" });
    const reopened = await openWorkbook(book.snapshot(), { calculation: openUniverWorkbookCalculation });
    try {
      expect(reopened.readCell({ sheetId: "summary", row: 0, column: 1 }).result).toEqual({ status: "error", code: "#N/A" });
    } finally { await reopened.close(); }
    await book.undo("restore");
    expect(read(0, 1)).toEqual({ status: "value", value: 41 });
    await book.commit(book.prepare({ operationId: "calculate", baseRevision: book.revision, commands: [
      { name: "recalculate", target: "workbook", params: {} }
    ] }).id);
    expect(read(0, 1)).toEqual({ status: "value", value: 41 });
    await book.commit(book.prepare({ operationId: "replace", baseRevision: book.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("summary", "A1"), params: { formula: "=1+2" } }
    ] }).id);
    expect(read(0, 1)).toEqual({ status: "value", value: 4 });
    await book.undo("restore-prediction");
    expect(read(0, 1)).toEqual({ status: "value", value: 41 });
  } finally { await book.close(); }
});

it("treats a deletion or a formula yielding the same number as a change of the source", async () => {
  const calculation = await openUniverWorkbookCalculation(snapshot);
  const address = { sheetId: "data", row: 0, column: 1 };
  const target = { sheetId: "summary", row: 0, column: 0 };
  const literal = data[1]!.input;
  try {
    for (const replacement of [null, { kind: "formula", formula: "=5*2" } as const]) {
      await calculation.apply([{ address, before: literal, after: replacement }]);
      expect(calculation.read(target)).toEqual({ status: "error", code: "#N/A" });
      await calculation.apply([{ address, before: replacement, after: literal }]);
      expect(calculation.read(target)).toEqual({ status: "value", value: 40 });
    }
  } finally { calculation.close(); }
});
