import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const seed: WorkbookSnapshot = {
  version: 1, id: "cut-ledger", name: "Cut ledger", revision: 0,
  structuredTables: [{ id: "sales", name: "Sales", range: parseWorkbookRange("summary", "F1:F2"),
    columns: ["Amount"], header: true, totals: false, showFilter: false }],
  sheets: [
    { id: "orders", name: "Orders", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "0007" } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=LEN(A1)+$A$2" } },
      { row: 1, column: 0, input: { kind: "value", value: 8 } }
    ], formats: [{ row: 0, column: 0, format: { bold: true } }] },
    { id: "summary", name: "汇总表", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "=Orders!$B$1+SUM(Sales[Amount])" } },
      { row: 0, column: 5, input: { kind: "value", value: "Amount" } },
      { row: 1, column: 5, input: { kind: "value", value: 10 } }
    ] }
  ]
};

const move: WorkbookCommandCall = { name: "moveCells", target: parseWorkbookRange("summary", "B4:C4"),
  params: { sourceSheetId: "orders", source: "A1:B1" } };

it("moves typed inputs and styles, keeps reference identity across sheets, and reverses the whole move", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const literal = { sheetId: "orders", row: 0, column: 0 };
  const newLiteral = { sheetId: "summary", row: 3, column: 1 };
  const newFormula = { sheetId: "summary", row: 3, column: 2 };
  const dependent = { sheetId: "summary", row: 0, column: 0 };
  try {
    await workbook.commit(workbook.prepare({ operationId: "move", baseRevision: 0, commands: [move] }).id);
    expect(workbook.readCell(literal).input).toBeNull();
    expect(workbook.readCell(newLiteral).input).toMatchObject({ value: "0007" });
    expect(workbook.readFormat(newLiteral).bold).toBe(true);
    expect(workbook.readFormat(literal).bold).toBeUndefined();
    expect(workbook.readCell(newFormula)).toMatchObject({ input: { formula: "=LEN(B4)+'Orders'!$A$2" }, result: { value: 12 } });
    expect(workbook.readCell(dependent)).toMatchObject({ input: { formula: "='汇总表'!$C$4+SUM(Sales[Amount])" }, result: { value: 22 } });
    await workbook.undo("undo");
    expect(workbook.readCell(newLiteral).input).toBeNull();
    expect(workbook.readCell(literal).input).toMatchObject({ value: "0007" });
    expect(workbook.readCell(dependent)).toMatchObject({ input: { formula: "=Orders!$B$1+SUM(Sales[Amount])" }, result: { value: 22 } });
    await workbook.redo("redo");
    expect(workbook.readCell(newFormula).result).toMatchObject({ value: 12 });
  } finally { await workbook.close(); }
}, 15_000);

it("checks dependent formula permissions before either side of a cut is changed", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: ranges => ranges.every(scope => scope.sheetId === "orders") });
  try {
    const local = { ...move, target: parseWorkbookRange("orders", "D1:E1") };
    expect(() => workbook.prepare({ operationId: "denied", baseRevision: 0, commands: [local] })).toThrow(/permission/iu);
    expect(workbook.snapshot()).toEqual(seed);
  } finally { await workbook.close(); }
});
