import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookAppearance, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../calculation";

const source = parseWorkbookRange("data", "B2:E5");
const table = { name: "Orders", range: source, header: true, totals: true,
  columns: ["Quantity", " Net amount", "Tax [local]", "Row net"], elements: {} };
const appearance: WorkbookAppearance = { styles: [], sheets: new Map([["data", {
  rows: new Map(), columns: [], merges: [], showGridlines: true, cellStyles: {}, tables: [table]
}]]) };
const summary = [
  "=SUM(orders[ net amount])",
  "=SUM(Orders[[#Data],[Quantity]:[ Net amount]])",
  "=SUM(Orders[Tax '[local']])",
  "=SUM(Orders[[#Totals],[ Net amount]])",
  "=COUNTA(Orders[#Headers])",
  "=SUM(Orders[[#Headers],[#Data],[Quantity]])",
  "=SUM(Orders[Missing])",
  "=SUM(Orders[ Net amount])+Data!B3",
  "=SUM(oRdErS)",
  "=Orders[@Quantity]"
];
const seed: WorkbookSnapshot = { id: "tables", name: "Structured ledger", version: 1, revision: 0, sheets: [
  { id: "data", name: "Data", cells: [
    ...table.columns.map((value, offset) => ({ row: 1, column: offset + 1, input: { kind: "value" as const, value } })),
    ...[[2, 100, 7], [3, 200, 13]].flatMap((values, offset) => values.map((value, column) =>
      ({ row: offset + 2, column: column + 1, input: { kind: "value" as const, value } }))),
    { row: 2, column: 4, input: { kind: "formula", formula: "=[@[ Net amount]]-[@[Tax '[local']]]" } },
    { row: 3, column: 4, input: { kind: "formula", formula: "=Orders[@[ Net amount]]-Orders[@[Tax '[local']]]" } },
    { row: 4, column: 2, input: { kind: "formula", formula: "=SUM([ Net amount])" } }
  ] },
  { id: "report", name: "Report", cells: summary.map((formula, row) => ({ row, column: 0, input: { kind: "formula", formula } })) }
] };

it("calculates named, unqualified, current-row and scoped table references against live inputs", async () => {
  const book = await openWorkbook(seed, { appearance, calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("data", "C3");
  try {
    /** @param row - Test formula row. @returns Its calculated result. */
    const report = (row: number) => book.readCell({ sheetId: "report", row, column: 0 }).result;
    for (const [row, value] of [300, 305, 20, 300, 4, 5].entries()) expect(report(row)).toEqual({ status: "value", value });
    expect(report(6)).toEqual({ status: "error", code: "#REF!" });
    expect(report(7)).toEqual({ status: "value", value: 302 });
    expect(report(8)).toEqual({ status: "value", value: 605 });
    expect(report(9)).toEqual({ status: "error", code: "#VALUE!" });
    expect(book.readCell({ sheetId: "data", row: 2, column: 4 }).result).toEqual({ status: "value", value: 93 });
    expect(book.readCell({ sheetId: "data", row: 3, column: 4 }).result).toEqual({ status: "value", value: 187 });
    await book.commit(book.prepare({ baseRevision: 0, operationId: "entry", commands: [
      { name: "setCells", target, params: { value: 140 } },
      { name: "setCells", target: parseWorkbookRange("report", "B1"), params: { formula: "=SUM(Orders[ Net amount])" } }
    ] }).id);
    expect(report(0)).toEqual({ status: "value", value: 340 });
    expect(book.readCell({ sheetId: "report", row: 0, column: 1 }).result).toEqual({ status: "value", value: 340 });
    expect(book.readCell({ sheetId: "data", row: 2, column: 4 }).result).toEqual({ status: "value", value: 133 });
    expect(book.snapshot().sheets[1]?.cells[0]?.input).toEqual({ kind: "formula", formula: summary[0] });
    await book.undo("restore-table-data");
    expect(report(0)).toEqual({ status: "value", value: 300 });
    expect(() => book.prepare({ baseRevision: book.revision, operationId: "disjoint-table-reference", commands: [
      { name: "setCells", target: parseWorkbookRange("report", "B1"), params: { formula: "=SUM(Orders[[#Headers],[#Totals],[Quantity]])" } }
    ] })).toThrow(/contiguous/iu);
    const array = book.prepare({ baseRevision: book.revision, operationId: "array-in-table", commands: [
      { name: "setCells", target: parseWorkbookRange("data", "E3"), params: { formula: "=SEQUENCE(1,2)" } }
    ] });
    await expect(book.commit(array.id)).rejects.toThrow(/outside the native table/iu);
    expect(book.readCell({ sheetId: "data", row: 2, column: 4 }).result).toEqual({ status: "value", value: 93 });
    expect(book.readCell({ sheetId: "data", row: 2, column: 5 }).result).toEqual({ status: "value", value: null });
  } finally { await book.close(); }
});
