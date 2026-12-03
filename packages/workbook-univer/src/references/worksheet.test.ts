import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const seed: WorkbookSnapshot = {
  version: 1, id: "ledger", name: "Ledger", revision: 0, sheets: [
    { id: "orders", name: "Orders", cells: [
      { row: 0, column: 0, input: { kind: "value", value: 7 } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=$A1*2" } }
    ] },
    { id: "summary", name: "Summary", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "=SUM(Orders!$A$1:B1)" } },
      { row: 0, column: 1, input: { kind: "formula", formula: '=IF(Orders!A1>0,"Orders!A1","")' } }
    ] }
  ]
};

it("renames qualified references, recalculates independent copies and restores deleted references", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("orders", "A1");
  const total = { sheetId: "summary", row: 0, column: 0 };
  /** @param operationId - Test transaction. @param commands - Commands to commit. @returns The committed receipt. */
  async function apply(operationId: string, commands: readonly WorkbookCommandCall[]) {
    return workbook.commit(workbook.prepare({ operationId, baseRevision: workbook.revision, commands }).id);
  }
  try {
    const receipt = await apply("rename", [{ name: "renameWorksheet", target, params: { name: "O'Brien 2026" } }]);
    expect(receipt).toMatchObject({ changedCells: 2, worksheetChanges: [{ after: { name: "O'Brien 2026" } }] });
    expect(workbook.readCell(total)).toMatchObject({ input: { formula: "=SUM('O''Brien 2026'!$A$1:B1)" }, result: { value: 21 } });
    expect(workbook.readCell({ ...total, column: 1 })).toMatchObject({
      input: { formula: '=IF(\'O\'\'Brien 2026\'!A1>0,"Orders!A1","")' }, result: { value: "Orders!A1" }
    });
    await apply("copy", [{ name: "duplicateWorksheet", target, params: { name: "Offline" } }]);
    const copied = workbook.worksheets()[1]!.id;
    await apply("position-and-edit", [
      { name: "moveWorksheet", target: parseWorkbookRange(copied, "A1"), params: { position: 3 } },
      { name: "setCells", target: parseWorkbookRange(copied, "A1"), params: { cells: [[{ kind: "value", value: 4 }]] } }
    ]);
    expect(workbook.worksheets().map(sheet => sheet.name)).toEqual(["O'Brien 2026", "Summary", "Offline"]);
    expect(workbook.readCell({ sheetId: copied, row: 0, column: 1 }).result).toMatchObject({ value: 8 });
    expect(workbook.readCell(total).result).toMatchObject({ value: 21 });
    await apply("delete", [{ name: "deleteWorksheet", target, params: {} }]);
    expect(workbook.readCell(total)).toMatchObject({ input: { formula: "=SUM(#REF!)" }, result: { status: "error", code: "#REF!" } });
    expect(workbook.readCell({ sheetId: copied, row: 0, column: 1 }).result).toMatchObject({ value: 8 });
    await workbook.undo("restore");
    expect(workbook.readCell(total).result).toMatchObject({ value: 21 });
    await workbook.redo("remove-again");
    expect(workbook.readCell(total).result).toMatchObject({ status: "error", code: "#REF!" });
  } finally { await workbook.close(); }
}, 15_000);

it("rejects renaming when it would change a formula on another worksheet without write permission", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: scopes => scopes.every(scope => scope.sheetId === "orders") });
  try {
    expect(() => workbook.prepare({ operationId: "rename", baseRevision: 0, commands: [
      { name: "renameWorksheet", target: parseWorkbookRange("orders", "A1"), params: { name: "Sales" } }
    ] })).toThrow(/permission/iu);
    expect(workbook.snapshot()).toEqual(seed);
  } finally { await workbook.close(); }
});
