import { expect, it } from "vitest";
import { openWorkbook } from "../../session/session";
import { parseWorkbookRange } from "../../model/range";

const target = parseWorkbookRange("data", "B1");
const formula = '=QUIREAI.TRANSLATE(A1,"英语")';

it("publishes a reviewed AI formula and result as one workbook transaction", async () => {
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Book", sheets: [{ id: "data", name: "Data", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "待回款" } }
  ] }] });
  const address = { sheetId: "data", row: 0, column: 1 };
  try {
    const candidate = workbook.prepare({ operationId: "new-formula", baseRevision: 0, commands: [
      { name: "applyAiFormulaResult", target, params: { formula, expectedFormula: null, result: "Pending Collection" } }
    ] });
    expect(workbook.readCell(address).input).toBeNull();
    await workbook.commit(candidate.id);
    expect(workbook.readCell(address)).toMatchObject({ input: { kind: "formula", formula }, result: { status: "value", value: "Pending Collection" } });
    const refreshed = workbook.prepare({ operationId: "refresh", baseRevision: 1, commands: [
      { name: "applyAiFormulaResult", target, params: { formula, expectedFormula: formula, result: "Awaiting Payment" } }
    ] });
    await workbook.commit(refreshed.id);
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: "Awaiting Payment" });
    await workbook.undo("undo-refresh");
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: "Pending Collection" });
    expect(workbook.commands().find(command => command.name === "applyAiFormulaResult")?.hostOnly).toBe(true);
  } finally { await workbook.close(); }
});
