import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../calculation";

const target = parseWorkbookRange("data", "A1:A2");
const snapshot: WorkbookSnapshot = {
  id: "scopes", version: 1, revision: 0, name: "税率",
  sheets: [
    { id: "data", name: "明细", cells: [
      { row: 0, column: 0, input: { kind: "value", value: 10 } },
      { row: 1, column: 0, input: { kind: "value", value: 20 } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=税率" } },
    ] },
    { id: "report", name: "汇总", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "=SUM(应收额)" } },
      { row: 0, column: 1, input: { kind: "formula", formula: "='明细'!税率+税率" } },
      { row: 0, column: 2, input: { kind: "formula", formula: "=LET(税率,2,税率)+税率" } }
    ] }
  ],
  definedNames: [
    { id: "amount", name: "应收额", target: { kind: "range", range: target } },
    { id: "global", name: "税率", target: { kind: "value", value: 10 } },
    { id: "local", name: "税率", scopeSheetId: "data", target: { kind: "value", value: 20 } }
  ]
};

it("evaluates a native range and qualified local override and refreshes named values without changing authored inputs", async () => {
  const workbook = await openWorkbook(snapshot, { calculation: openUniverWorkbookCalculation });
  const address = { sheetId: "report", row: 0, column: 1 };
  const localAddress = { ...address, sheetId: "data" };
  try {
    expect([0, 1, 2].map(column => workbook.readCell({ ...address, column }).result)).toEqual([
      { status: "value", value: 30 }, { status: "value", value: 30 }, { status: "value", value: 12 }
    ]);
    expect(workbook.readCell(localAddress).result).toEqual({ status: "value", value: 20 });
    await expect(workbook.traceFormula(parseWorkbookRange("report", "A1"), { direction: "precedents" }))
      .resolves.toMatchObject({ ranges: [target] });
    await expect(workbook.traceFormula(target, { direction: "dependents" }))
      .resolves.toMatchObject({ ranges: [parseWorkbookRange("report", "A1")] });
    const local = workbook.prepare({ operationId: "retarget", baseRevision: 0, commands: [
      { name: "defineWorkbookName", target, params: { id: "local", name: "税率", scopeSheetId: "data", value: 45 } }
    ] });
    expect(local.changedCells).toBe(0);
    await workbook.commit(local.id);
    expect(workbook.readCell(address)).toMatchObject({
      input: { formula: "='明细'!税率+税率" }, result: { status: "value", value: 55 }
    });
    await workbook.undo("restore local");
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: 30 });
    const renamed = workbook.prepare({ operationId: "rename-sheet", baseRevision: workbook.revision, commands: [
      { name: "renameWorksheet", target, params: { name: "业务明细" } }
    ] });
    await workbook.commit(renamed.id);
    expect(workbook.readCell(address)).toMatchObject({
      input: { formula: "='业务明细'!税率+税率" }, result: { status: "value", value: 30 }
    });
    const removed = workbook.prepare({ operationId: "remove-global", baseRevision: workbook.revision, commands: [
      { name: "removeWorkbookName", target, params: { id: "global" } }
    ] });
    await workbook.commit(removed.id);
    expect(workbook.readCell(address).result).toEqual({ status: "error", code: "#NAME?" });
    expect(workbook.readCell(localAddress).result).toEqual({ status: "value", value: 20 });
  } finally { await workbook.close(); }
});
