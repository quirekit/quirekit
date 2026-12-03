import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookAppearance, type WorkbookStructuredTable, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../calculation";

const range = parseWorkbookRange("data", "A1:C5");
const flagsRange = parseWorkbookRange("data", "E1:F4");
const rule = { kind: "values", values: ["100", "25"], blanks: false } as const;
const revenue: WorkbookStructuredTable = { id: "revenue", name: "Revenue", range, columns: ["Product", "Amount", "Double"],
  header: true, totals: true, showFilter: true,
  filter: { range: parseWorkbookRange("data", "A1:C4"), columns: [{ column: 1, rule }], hiddenRows: [2] } };
const flags: WorkbookStructuredTable = { id: "flags", name: "Flags", range: flagsRange, columns: ["Flag", "Group"], header: true,
  totals: false, showFilter: true, filter: { range: flagsRange, hiddenRows: [1], columns: [{ column: 4, rule: { ...rule, values: ["Yes"] } }] },
  hiddenTotals: [{ column: 5, input: { kind: "formula", formula: "=SUM(Revenue[Amount])+SUM([Group])" } }] };
const appearance: WorkbookAppearance = { styles: [{}, { background: "#FFF2CC" }], sheets: new Map([["data", {
  rows: new Map(), columns: [], cellStyles: { 1: { 1: 1 } }, merges: [], showGridlines: true,
  tables: [{ ...revenue, filter: undefined, elements: {
    headerRow: { format: { background: "#4F81BD", color: "#FFFFFF", bold: true } },
    firstRowStripe: { format: { background: "#DCE6F1" } }, totalRow: { format: { bold: true } }
  } }]
}]]) };

const cellInputs = ["Product", "Amount", "Double", "Alpha", 100, "=[@Amount]*2", "Beta", 50, "=[@Amount]*2",
  "Gamma", 25, "=[@Amount]*2", "Total", "=SUBTOTAL(109,[Amount])"];
const source: WorkbookSnapshot = { id: "table-conversion", name: "Table conversion", version: 1, revision: 0,
  structuredTables: [revenue, flags], sheets: [
    { id: "data", name: "Data Set", dimensions: { rows: [{ first: 3, last: 3, hidden: true }], columns: [] },
      cells: [
        ...cellInputs.map((value, index) => ({ row: Math.floor(index / 3), column: index % 3, input: typeof value === "string" && value.startsWith("=")
          ? { kind: "formula" as const, formula: value } : { kind: "value" as const, value } })),
        ...["Flag", "Group", "No", 1, "Yes", 2, "Yes", 3].map((value, index) => ({ row: Math.floor(index / 2), column: index % 2 + 4,
          input: { kind: "value" as const, value } }))
      ], conditionalFormats: [{ id: "table-body-condition", ranges: [parseWorkbookRange("data", "C2:C4")],
        predicate: { kind: "formula", formula: "=COUNT(Revenue)>0" }, style: { bold: true }, stopIfTrue: false }] },
    { id: "report", name: "Report", cells: ["=SUM(Revenue[Amount])+SUM(Flags[Group])", "=SUM(Revenue)", "=Revenue[[#Totals],[Amount]]",
      '="Revenue[Amount]"', "=LET(Revenue,7,Revenue)"].map((formula, row) => ({ row, column: 0, input: { kind: "formula", formula } })),
      validations: [{ range: parseWorkbookRange("report", "C2:C4"), definition: { type: "custom", formula: "=COUNT(Revenue)>0" } }] }
  ] };

it("converts only the chosen table and preserves styles, other filters, rule semantics and undo", async () => {
  let permitReport = true;
  const book = await openWorkbook(source, { appearance, calculation: openUniverWorkbookCalculation,
    authorizeWrite: scopes => permitReport || scopes.every(scope => scope.sheetId !== "report") });
  const change = { name: "convertStructuredTableToRange", target: parseWorkbookRange("data", "B2"), params: { id: revenue.id } };
  const stylePoints = [0, 1, 2, 3, 4].map(row => ({ sheetId: "data", row, column: 2 }));
  /** @returns A sample of effective header, stripe, body and blank total styles. */
  const styles = () => stylePoints.map(book.readFormat);
  /** @param row - Report row. @returns Its formula input and calculation. */
  const report = (row: number) => book.readCell({ sheetId: "report", row, column: 0 });
  const before = styles();
  try {
    expect(book.filteredRows("data")).toEqual([1, 2]);
    expect(report(2).result).toMatchObject({ value: 0 });
    permitReport = false;
    expect(() => book.prepare({ operationId: "denied", baseRevision: book.revision, commands: [change] })).toThrow(/permission/iu);
    expect(book.snapshot().structuredTables?.map(table => table.id)).toEqual([revenue.id, flags.id]);
    permitReport = true;
    const candidate = book.prepare({ operationId: "convert", baseRevision: book.revision, commands: [change] });
    expect(candidate.structuredTableChanges).toEqual(expect.arrayContaining([expect.objectContaining({ id: revenue.id, after: null })]));
    await book.commit(candidate.id);
    expect(book.structuredTableAt({ sheetId: "data", row: 0, column: 0 })).toBeUndefined();
    expect(book.filteredRows("data")).toEqual([1]);
    expect(book.isCellHidden({ sheetId: "data", row: 3, column: 0 })).toBe(true);
    expect(styles()).toEqual(before);
    expect(book.readFormat({ sheetId: "data", row: 1, column: 1 }).background).toBe("#FFF2CC");
    expect(book.readCell({ sheetId: "data", row: 1, column: 2 }).input).toMatchObject({ formula: "='Data Set'!$B$2*2" });
    expect(report(0)).toMatchObject({ input: { formula: "=SUM('Data Set'!$B$2:$B$4)+SUM(Flags[Group])" }, result: { value: 181 } });
    expect(report(1)).toMatchObject({ input: { formula: "=SUM('Data Set'!$A$2:$C$4)" }, result: { value: 525 } });
    expect(report(2)).toMatchObject({ input: { formula: "='Data Set'!$B$5" }, result: { value: 50 } });
    expect(report(3).input).toMatchObject({ formula: '="Revenue[Amount]"' });
    expect(report(4).input).toMatchObject({ formula: "=LET(Revenue,7,Revenue)" });
    const checkpoint = book.snapshot();
    expect(checkpoint.structuredTables?.[0]?.hiddenTotals?.[0]?.input).toMatchObject({ formula: "=SUM('Data Set'!$B$2:$B$4)+SUM([Group])" });
    expect(checkpoint.sheets[0]?.conditionalFormats?.[0]?.predicate).toMatchObject({ formula: "=COUNT('Data Set'!$A$2:$C$4)>0" });
    expect(checkpoint.sheets[1]?.validations?.[0]?.definition).toMatchObject({ formula: "=COUNT('Data Set'!$A$2:$C$4)>0" });
    await book.undo("undo-conversion");
    expect(book.filteredRows("data")).toEqual([1, 2]);
    expect(report(2).input).toMatchObject({ formula: "=Revenue[[#Totals],[Amount]]" });
    expect(styles()).toEqual(before);
    await book.redo("redo-conversion");
    expect(report(2).result).toMatchObject({ value: 50 });
  } finally { await book.close(); }
});
