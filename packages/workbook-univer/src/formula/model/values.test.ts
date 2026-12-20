import { FormulaDataModel } from "@univerjs/engine-formula";
import { openWorkbook, parseWorkbookRange, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it, vi } from "vitest";
import { openUniverWorkbookCalculation } from "../../calculation";

const values: WorkbookSnapshot = { version: 1, revision: 0, id: "ledger", name: "Ledger", sheets: [
  { id: "sales", name: "Sales", cells: [{ row: 0, column: 0, input: { kind: "value", value: 4 } }] },
  { id: "rates", name: "Rates", visibility: "hidden", cells: [{ row: 0, column: 0, input: { kind: "value", value: 2 } }] }
] };
const amount = { sheetId: "sales", row: 0, column: 0 };
const result = { sheetId: "sales", row: 0, column: 1 };
const range = parseWorkbookRange("sales", "A1");

/** @param book - Session under test. @param command - Next published operation.
 * @returns Committed revision after calculation has settled. */
function commit(book: WorkbookSession, command: Parameters<WorkbookSession["prepare"]>[0]["commands"][number]) {
  return book.commit(book.prepare({ baseRevision: book.revision, operationId: "edit-" + book.revision, commands: [command] }).id);
}

it("skips formula collection across literal edits and history until the first dependent formula", async () => {
  const collect = vi.spyOn(FormulaDataModel.prototype, "getFormulaData");
  const book = await openWorkbook(values, { calculation: openUniverWorkbookCalculation });
  try {
    await commit(book, { name: "setCells", target: range, params: { value: 7 } });
    await book.undo("restore-four");
    expect(book.readCell(amount).result).toEqual({ status: "value", value: 4 });
    await book.redo("restore-seven");
    expect(book.readCell(amount).result).toEqual({ status: "value", value: 7 });
    expect(collect).not.toHaveBeenCalled();
    await commit(book, { name: "setCells", target: parseWorkbookRange("sales", "B1"), params: { formula: "=A1*Rates!A1" } });
    expect(collect).toHaveBeenCalled();
    expect(book.readCell(result).result).toEqual({ status: "value", value: 14 });
    await commit(book, { name: "setCells", target: range, params: { value: 9 } });
    expect(book.readCell(result).result).toEqual({ status: "value", value: 18 });
    await book.undo("restore-total");
    expect(book.readCell(result).result).toEqual({ status: "value", value: 14 });
  } finally { collect.mockRestore(); await book.close(); }
});

it("runs predicate probes and the first formula condition against the updated literal matrix", async () => {
  const native = await openUniverWorkbookCalculation(values);
  try {
    const probes = [{ address: result, formula: "=A1=Rates!A1" }];
    expect(await native.testFormulas!(probes)).toEqual([false]);
    await native.apply([{ address: amount, before: { kind: "value", value: 4 }, after: { kind: "value", value: 2 } }]);
    expect(await native.testFormulas!(probes)).toEqual([true]);
  } finally { native.close(); }

  const book = await openWorkbook(values, { calculation: openUniverWorkbookCalculation });
  try {
    await commit(book, { name: "setConditionalFormat", target: range, params: {
      id: "due", predicate: { kind: "formula", formula: "=A1>Rates!A1" }, style: { background: "#FCE8E6" }
    } });
    expect(book.conditionalPreviewMatches("sales", "due")).toEqual({ 0: { 0: true } });
    await commit(book, { name: "setCells", target: range, params: { value: 1 } });
    expect(book.conditionalPreviewMatches("sales", "due")).toEqual({});
  } finally { await book.close(); }
});

it("records potential array sources during the scheduled input pass without rereading the store", async () => {
  const visitInputs = vi.fn(() => { throw new Error("unexpected synchronous pass"); });
  const native = await openUniverWorkbookCalculation.openFromInputs!({
    ...values, visitInputs,
    async visitInputsInBatches(sheetId, visit) {
      if (sheetId === "sales") visit(0, 0, { kind: "formula", formula: "=SEQUENCE(2)" });
    }
  });
  try {
    expect(visitInputs).not.toHaveBeenCalled();
    expect(native.read({ ...amount, row: 1 })).toEqual({ status: "value", value: 2 });
  } finally { native.close(); }
});

it("keeps automatic calculation when the only expression is on a hidden worksheet", async () => {
  const book = await openWorkbook({ ...values, sheets: [values.sheets[0]!, { ...values.sheets[1]!,
    cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=Sales!A1+10" } }] }] },
  { calculation: openUniverWorkbookCalculation });
  const hidden = { ...amount, sheetId: "rates" };
  try {
    expect(book.readCell(hidden).result).toEqual({ status: "value", value: 14 });
    await commit(book, { name: "setCells", target: range, params: { value: 1 } });
    expect(book.readCell(hidden).result).toEqual({ status: "value", value: 11 });
  } finally { await book.close(); }
});
