import { describe, expect, it } from "vitest";
import { openWorkbook } from "../../session/session";
import { parseWorkbookRange } from "../../model/range";
import { planWorkbookAiFormulas } from "./plan";
import { parseWorkbookAiFormula } from "./recipe";

describe("AI function formula operands", () => {
  it("binds output rows to separately typed operands and quotes cross-sheet names and arguments", async () => {
    const workbook = await openWorkbook({ version: 1, revision: 0, id: "test", name: "Workbook", sheets: [
      { id: "in", name: "April's Data", cells: [
        { row: 1, column: 0, input: { kind: "value", value: "0007" } },
        { row: 1, column: 1, input: { kind: "value", value: 120 } },
        { row: 2, column: 0, input: { kind: "value", value: "0008" } },
        { row: 2, column: 1, input: { kind: "value", value: false } }
      ] },
      { id: "out", name: "Report", cells: [] }
    ] });
    try {
      const plan = planWorkbookAiFormulas(workbook, { mode: "create", fn: "extract",
        source: parseWorkbookRange("in", "A2:B3"), destination: parseWorkbookRange("out", "C2:C3"), parameter: '请提取 "编号"' });
      expect(plan.entries.map(entry => entry.values)).toEqual([[["0007", 120]], [["0008", false]]]);
      expect(plan.entries[0]?.formula).toBe('=QUIREAI.EXTRACT(\'April\'\'s Data\'!A2:B2,"请提取 ""编号""")');
      expect(parseWorkbookAiFormula(plan.entries[0]!.formula)).toEqual({
        fn: "extract", source: { sheetName: "April's Data", address: "A2:B2" }, argument: '请提取 "编号"'
      });
      expect(() => planWorkbookAiFormulas(workbook, { mode: "create", fn: "translate",
        source: parseWorkbookRange("in", "A2:B3"), destination: parseWorkbookRange("in", "A2"), parameter: "英语" })).toThrow("分开的");
    } finally { await workbook.close(); }
  });

  it("refreshes a producer formula using the current parameter cell and preserves the original expression", async () => {
    const formula = "=_wpsfn.WPSAI.SUMMARIZE(A2,$B$1)";
    const workbook = await openWorkbook({ version: 1, revision: 5, id: "test", name: "Workbook", sheets: [
      { id: "data", name: "Data", cells: [
        { row: 0, column: 1, input: { kind: "value", value: 50 } },
        { row: 1, column: 0, input: { kind: "value", value: "A new order arrived." } },
        { row: 1, column: 2, input: { kind: "formula", formula, externalResult: { status: "value", value: "Old summary" } } }
      ] }
    ] });
    try {
      expect(planWorkbookAiFormulas(workbook, { mode: "refresh", selection: parseWorkbookRange("data", "C2:C3") })).toMatchObject({
        revision: 5, entries: [{ expectedFormula: formula, formula, parameter: "50", fn: "summarize",
          parameterSource: { sheetId: "data", startRow: 0, startColumn: 1 }, previous: { status: "value", value: "Old summary" } }]
      });
      expect(parseWorkbookAiFormula('=WPSAI.CLASSIFY(A1,TEXTJOIN(",",TRUE,B1:B4))')).toBeUndefined();
      expect(parseWorkbookAiFormula('=QUIREAI.TRANSLATE(\'[Other.xlsx]Data\'!A1,"English")')).toBeUndefined();
    } finally { await workbook.close(); }
  });
});
