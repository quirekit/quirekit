import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookAppearance, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "./index";

it("evaluates mixed references, separated ranges and errors against the committed workbook", async () => {
  const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "conditions", name: "Conditions", sheets: [
    { id: "tasks", name: "计划", cells: [
      { row: 0, column: 1, input: { kind: "value", value: 5 } },
      { row: 0, column: 2, input: { kind: "value", value: 9 } },
      { row: 0, column: 3, input: { kind: "value", value: 3 } },
      { row: 1, column: 0, input: { kind: "value", value: 8 } },
      { row: 2, column: 0, input: { kind: "value", value: 4 } },
      { row: 3, column: 0, input: { kind: "value", value: 1 } }
    ] },
    { id: "reference", name: "基准", cells: [{ row: 0, column: 0, input: { kind: "value", value: 1 } }] }
  ] };
  const appearance: WorkbookAppearance = { styles: [], sheets: new Map([["tasks", {
    rows: new Map(), columns: [], merges: [], showGridlines: true, cellStyles: {},
    conditionalPreviews: [
      { kind: "formula", id: "mixed", ranges: ["D3:D4", "B2:C2"].map(address => parseWorkbookRange("tasks", address)), stopIfTrue: false,
        formula: "=AND($A3>=D$1,'基准'!$A$1=1)", style: { background: "#101199" } },
      { kind: "formula", id: "bands", ranges: ["D3", "B4:B5"].map(address => parseWorkbookRange("tasks", address)), stopIfTrue: false,
        formula: "=MOD(ROW(),2)=1", style: { background: "#D9D9D9" } },
      { kind: "formula", id: "column", ranges: [parseWorkbookRange("tasks", "D2:F2")], stopIfTrue: false,
        formula: "=COLUMN()=4", style: { background: "#005038" } },
      { kind: "formula", id: "invalid", ranges: [parseWorkbookRange("tasks", "A1")], stopIfTrue: true,
        formula: "=1/0", style: { background: "#FF0000" } }
    ]
  }]]) };
  const workbook = await openWorkbook(seed, { appearance, calculation: openUniverWorkbookCalculation, isEditable: () => false });
  try {
    expect(workbook.conditionalPreviewMatches("tasks", "mixed")).toEqual({ 0: { 0: true }, 1: { 2: true } });
    expect(workbook.conditionalPreviewMatches("tasks", "bands")).toEqual({ 0: { 0: true }, 2: { [-2]: true } });
    expect(workbook.conditionalPreviewMatches("tasks", "column")).toEqual({ 0: { 0: true } });
    expect(workbook.conditionalPreviewMatches("tasks", "invalid")).toEqual({});
    expect(workbook.conditionalPreviewMatches("reference", "mixed")).toBeUndefined();
    expect(workbook.snapshot()).toMatchObject(seed);
    expect(() => workbook.prepare({ baseRevision: 0, operationId: "blocked",
      commands: [{ name: "setCells", target: parseWorkbookRange("tasks", "A2"), params: { cells: [[{ kind: "value", value: 17 }]] } }] })).toThrow(/write permission/u);
  } finally { await workbook.close(); }
});
