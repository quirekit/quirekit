import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../calculation";

/** @param a1 - Excel coordinates. @returns A range on the sample input sheet. */
const range = (a1: string) => parseWorkbookRange("entries", a1);
/** @param row - Zero-based row. @param column - Zero-based column. @returns A cell on the input sheet. */
const at = (row: number, column: number) => ({ sheetId: "entries", row, column });
let nextOperation = 0;

/** @param book - Workbook session. @param commands - Native edits tested as one candidate. @returns Its publication. */
function commit(book: WorkbookSession, ...commands: Parameters<WorkbookSession["prepare"]>[0]["commands"]) {
  return book.commit(book.prepare({ operationId: "validation-" + ++nextOperation,
    baseRevision: book.revision, commands }).id);
}

it("checks the actual entered cells together without placing the validation formulas in the workbook", async () => {
  const book = await openWorkbook({ id: "book", name: "Entries", version: 1, revision: 0, sheets: [
    { id: "entries", name: "Entries", cells: [] }
  ] }, { calculation: openUniverWorkbookCalculation });
  try {
    const rule = { name: "setDataValidation", target: range("F2:F4"), params: { type: "custom",
      formula: "=AND(ISNUMBER(F2),COUNTIF($F$2:$F$4,F2)=1)", allowBlank: true, alert: { level: "stop" } } };
    await commit(book, rule);
    const duplicate = { name: "setCells", target: range("F2:F3"), params: { cells: [[{ kind: "value", value: 5 }], [{ kind: "value", value: 5 }]] } };
    await expect(commit(book, duplicate)).rejects.toMatchObject({ code: "validation-blocked", count: 2 });
    expect(book.revision).toBe(1);
    expect(book.snapshot().sheets[0]?.cells).toEqual([]);
    await commit(book, { ...duplicate, params: { cells: [[{ kind: "value", value: 5 }], [{ kind: "formula", formula: "=F2+1" }]] } });
    expect(book.readCell(at(2, 5)).result).toEqual({ status: "value", value: 6 });
    expect(book.snapshot().sheets[0]?.cells).toHaveLength(2);
    await book.undo("undo-distinct");
    expect(book.snapshot().sheets[0]?.cells).toEqual([]);
  } finally { await book.close(); }
});

it("rebases rules after splitting coverage, moving rows and shifting cells", async () => {
  const book = await openWorkbook({ id: "book", name: "Entries", version: 1, revision: 0, sheets: [
    { id: "entries", name: "Entries", cells: [] }
  ] }, { calculation: openUniverWorkbookCalculation });
  try {
    await commit(book, { name: "setDataValidation", target: range("F2:F5"), params: { type: "custom",
      formula: "=F2>=$E2", alert: { level: "stop" } } });
    await commit(book, { name: "clearDataValidation", target: range("F3"), params: {} });
    expect(book.validationAt(at(3, 5))?.rule).toMatchObject({ range: range("F4:F5"), definition: { formula: "=F4>=$E4" } });
    await commit(book, { name: "insertRows", target: range("F4"), params: {} });
    expect(book.validationAt(at(4, 5))?.rule).toMatchObject({ range: range("F5:F6"), definition: { formula: "=F5>=$E5" } });
    await commit(book, { name: "deleteCells", target: range("F2"), params: { direction: "up" } });
    expect(book.validationAt(at(3, 5))?.rule).toMatchObject({ range: range("F4:F5"), definition: { formula: "=F4>=$E5" } });
    await book.undo("reverse-shift");
    expect(book.validationAt(at(4, 5))?.rule).toMatchObject({ range: range("F5:F6"), definition: { formula: "=F5>=$E5" } });
  } finally { await book.close(); }
});

it("checks named and direct dependencies against preserved caches in manual calculation", async () => {
  const book = await openWorkbook({
    id: "manual", name: "Limits", version: 1, revision: 0, calculationSettings: { mode: "manual", iterativeCalculation: false,
      maxIterations: 100, maxChange: 0.001 },
    sheets: [{ id: "entries", name: "Entries", cells: [{ row: 0, column: 7, input: { kind: "formula", formula: "=Limits!A1*2" } }] },
      { id: "limits", name: "Limits", cells: [{ row: 0, column: 0, input: { kind: "value", value: 6 } }] }],
    definedNames: [{ id: "limit", name: "MaxAllowed", scopeSheetId: "entries",
      target: { kind: "range", range: parseWorkbookRange("limits", "A1") } }],
    formulaResults: [{ sheetId: "entries", row: 0, column: 7, result: { status: "value", value: 12 } }]
  }, { calculation: openUniverWorkbookCalculation });
  try {
    const limits = parseWorkbookRange("limits", "A1");
    await commit(book, { name: "setDataValidation", target: range("F2:F3"), params: { type: "custom",
      formula: "=AND(F2<=$H$1+MaxAllowed,COLUMN()=6,Limits!$A$1>0)", alert: { level: "stop" } } });
    await commit(book, { name: "setCells", target: limits, params: { value: 4 } },
      { name: "setCells", target: range("F3"), params: { value: 15 } });
    expect(book.readCell(at(0, 7)).result).toEqual({ status: "value", value: 12 });
    await commit(book, { name: "renameWorksheet", target: limits, params: { name: "Input Limits" } });
    expect(book.validationAt(at(2, 5))?.rule.definition).toMatchObject({
      formula: "=AND(F2<=$H$1+MaxAllowed,COLUMN()=6,'Input Limits'!$A$1>0)"
    });
    await commit(book, { name: "defineWorkbookName", target: limits,
      params: { id: "limit", name: "AllowedAmount", scopeSheetId: "entries" } });
    expect(book.validationAt(at(2, 5))?.rule.definition).toMatchObject({
      formula: "=AND(F2<=$H$1+AllowedAmount,COLUMN()=6,'Input Limits'!$A$1>0)"
    });
    await commit(book, { name: "recalculate", target: "workbook", params: {} });
    expect(book.readCell(at(0, 7)).result).toEqual({ status: "value", value: 8 });
    await expect(commit(book, { name: "setCells", target: range("F3"), params: { value: 14 } })).rejects.toMatchObject({ code: "validation-blocked" });
    expect(book.readCell(at(2, 5)).input).toEqual({ kind: "value", value: 15 });
  } finally { await book.close(); }
});

it("checks authorization at publication after the asynchronous predicate finishes", async () => {
  let writable = true;
  let start!: () => void, resume!: () => void;
  const started = new Promise<void>(resolve => { start = resolve; });
  const resumed = new Promise<void>(resolve => { resume = resolve; });
  const book = await openWorkbook({ id: "permission", name: "Entries", version: 1, revision: 0, sheets: [
    { id: "entries", name: "Entries", cells: [] }
  ] }, {
    isEditable: () => writable,
    /** @param snapshot - Candidate inputs. @param appearance - Retained view. @returns A calculator paused in validation. */
    async calculation(snapshot, appearance) {
      const native = await openUniverWorkbookCalculation(snapshot, appearance);
      return { ...native,
        /** @param probes - Pending predicates. @returns The computed validation values. */
        async testFormulas(probes) {
          start();
          await resumed;
          return native.testFormulas!(probes);
        }
      };
    }
  });
  try {
    await commit(book, { name: "setDataValidation", target: range("A1"), params: { type: "custom", formula: "=A1=5", alert: { level: "stop" } } });
    const edit = commit(book, { name: "setCells", target: range("A1"), params: { value: 5 } });
    await started;
    expect(book.readCell(at(0, 0)).input).toBeNull();
    writable = false;
    resume();
    await expect(edit).rejects.toThrow();
    expect(book.revision).toBe(1);
    expect(book.readCell(at(0, 0)).input).toBeNull();
  } finally { resume(); await book.close(); }
});
