import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "./calculation";

it("calculates with native errors independently of text containing the same characters", async () => {
  const seed: WorkbookSnapshot = { version: 1, id: "typed-errors", name: "Typed errors", revision: 0, sheets: [
    { id: "data", name: "Data", cells: [
      { row: 0, column: 0, input: { kind: "error", code: "#DIV/0!" } },
      { row: 0, column: 1, input: { kind: "value", value: "#DIV/0!" } },
      { row: 1, column: 0, input: { kind: "formula", formula: "=IFERROR(A1,42)" } },
      { row: 1, column: 1, input: { kind: "formula", formula: "=IFERROR(B1,42)" } },
      { row: 2, column: 0, input: { kind: "formula", formula: "=SUM(A1)" } }
    ] }
  ] };
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    expect(workbook.readCell({ sheetId: "data", row: 0, column: 0 }).result).toEqual({ status: "error", code: "#DIV/0!" });
    expect(workbook.readCell({ sheetId: "data", row: 1, column: 0 }).result).toEqual({ status: "value", value: 42 });
    expect(workbook.readCell({ sheetId: "data", row: 1, column: 1 }).result).toEqual({ status: "value", value: "#DIV/0!" });
    expect(workbook.readCell({ sheetId: "data", row: 2, column: 0 }).result).toEqual({ status: "error", code: "#DIV/0!" });
    const replacement = workbook.prepare({ operationId: "replace-native-error", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange("data", "A1"), params: { value: 3 } }
    ] });
    await workbook.commit(replacement.id);
    expect(workbook.readCell({ sheetId: "data", row: 2, column: 0 }).result).toEqual({ status: "value", value: 3 });
    await workbook.undo("restore-native-error");
    expect(workbook.readCell({ sheetId: "data", row: 2, column: 0 }).result).toEqual({ status: "error", code: "#DIV/0!" });
  } finally { await workbook.close(); }
});
