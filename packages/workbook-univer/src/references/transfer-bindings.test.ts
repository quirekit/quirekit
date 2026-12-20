import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const amounts = parseWorkbookRange("orders", "A2:A3");
const destination = parseWorkbookRange("report", "D5:D6");
const move: WorkbookCommandCall = { name: "moveCells", target: parseWorkbookRange("report", "D5:E6"),
  params: { sourceSheetId: "orders", source: "A2:B3" } };
const seed: WorkbookSnapshot = {
  id: "cut-names", name: "Ledger", version: 1, revision: 0,
  sheets: [
    { id: "orders", name: "O'Brien", cells: [
      { row: 1, column: 0, input: { kind: "value", value: 2 } },
      { row: 2, column: 0, input: { kind: "value", value: 5 } },
      { row: 1, column: 1, input: { kind: "formula", formula: "=A2*Rate" } },
      { row: 2, column: 1, input: { kind: "formula", formula: '=LET(Rate,1,Rate)+LEN("Rate")+rate' } }
    ] },
    { id: "report", name: "汇总", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "=SUM(Amounts)" } }
    ] }
  ],
  definedNames: [
    { id: "total", name: "Amounts", target: { kind: "range", range: amounts } },
    { id: "local", name: "Rate", scopeSheetId: "orders", target: { kind: "value", value: 3 } },
    { id: "other", name: "Rate", scopeSheetId: "report", target: { kind: "value", value: 10 } }
  ]
};

it("moves a complete named vector, preserving local bindings, quoted text and LET parameters across worksheets", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const total = { sheetId: "report", row: 0, column: 0 };
  const product = { ...total, row: 4, column: 4 };
  try {
    expect(workbook.readCell(total).result).toMatchObject({ value: 7 });
    await workbook.commit(workbook.prepare({ operationId: "move", baseRevision: 0, commands: [move] }).id);
    expect(workbook.readCell(product)).toMatchObject({
      input: { formula: "=D5*'O''Brien'!Rate" }, result: { value: 6 }
    });
    expect(workbook.readCell({ ...product, row: 5 })).toMatchObject({
      input: { formula: `=LET(Rate,1,Rate)+LEN("Rate")+'O''Brien'!rate` }, result: { value: 8 }
    });
    expect(workbook.readCell(total).result).toMatchObject({ value: 7 });
    await expect(workbook.traceFormula(parseWorkbookRange("report", "A1"), { direction: "precedents" }))
      .resolves.toMatchObject({ ranges: [destination] });
    await workbook.undo("undo");
    expect(workbook.readCell({ sheetId: "orders", row: 1, column: 1 })).toMatchObject({
      input: { formula: "=A2*Rate" }, result: { value: 6 }
    });
    expect(workbook.snapshot().definedNames).toEqual(seed.definedNames);
    await workbook.redo("redo");
    expect(workbook.readCell(product).result).toMatchObject({ value: 6 });
    expect(workbook.readCell(total).result).toMatchObject({ value: 7 });
  } finally { await workbook.close(); }
}, 15_000);

it("rejects an ambiguous move before a destination local name can shadow a workbook parameter", async () => {
  const workbook = await openWorkbook({ ...seed, definedNames: seed.definedNames!.map(name =>
    name.id === "local" ? { ...name, scopeSheetId: undefined } : name) }, { calculation: openUniverWorkbookCalculation });
  try {
    const before = workbook.snapshot();
    expect(() => workbook.prepare({ operationId: "cut", baseRevision: 0, commands: [move] }))
      .toThrow(expect.objectContaining({ code: "operation-conflict" }));
    expect(workbook.snapshot()).toEqual(before);
  } finally { await workbook.close(); }
});
