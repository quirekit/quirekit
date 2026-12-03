import { openWorkbookJournal, parseWorkbookRange, type WorkbookCommandCall, type WorkbookCommandTarget, type WorkbookJournalEntry,
  type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const snapshot: WorkbookSnapshot = { version: 1, revision: 0, id: "spill-reference", name: "动态引用", sheets: [
  { id: "report", name: "汇总", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "=SUM('来源''明细'!$B$1#)" } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=ROWS('来源''明细'!$B$1#)" } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=TRANSPOSE('来源''明细'!$B$1#)" } },
    { row: 4, column: 0, input: { kind: "formula", formula: "=SUM(_xlfn.ANCHORARRAY('来源''明细'!$B$1))" } },
    { row: 5, column: 0, input: { kind: "formula", formula: "=SUM('来源''明细'!$B$2#)" } },
    { row: 6, column: 0, input: { kind: "formula", formula: "=SUM('来源''明细'!$A$1#)" } },
  ] },
  { id: "data", name: "来源'明细", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 3 } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=SEQUENCE(A1,1,11)" } }
  ] }
] };

/** @param book - Published or isolated workbook. @param sheet - Owner. @param a1 - Single address. @returns Value and source input. */
function cell(book: Pick<WorkbookSession, "readCell">, sheet: string, a1: string) {
  const { startRow: row, startColumn: column } = parseWorkbookRange(sheet, a1);
  return book.readCell({ sheetId: sheet, row, column });
}

/** @param book - Target workbook. @param id - Replayable identity. @param commands - Batch of native workbook commands. */
async function commit(book: WorkbookSession, id: string, ...commands: WorkbookCommandCall<WorkbookCommandTarget>[]) {
  return book.commit(book.prepare({ operationId: id, baseRevision: book.revision, commands }).id);
}

/** @param a1 - Data input cell. @param value - Number or clear action. @returns Shared cell command. */
function set(a1: string, value: number | null): WorkbookCommandCall {
  return { name: "setCells", target: parseWorkbookRange("data", a1), params: { value } };
}

it("reads the complete cross-sheet array and follows it through singleton, replay and obstruction", async () => {
  const entries: WorkbookJournalEntry[] = [];
  const owner = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation, persist(entry) { entries.push(entry); } });
  const replica = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  const book = owner.session;
  try {
    expect(cell(book, "report", "A1").result).toEqual({ status: "value", value: 36 });
    expect(cell(book, "report", "B1").result).toEqual({ status: "value", value: 3 });
    expect(cell(book, "report", "E1")).toMatchObject({ input: null, result: { status: "value", value: 13 } });
    expect(cell(book, "report", "A5").result).toEqual({ status: "value", value: 36 });
    for (const a1 of ["A6", "A7"]) expect(cell(book, "report", a1).result).toEqual({ status: "error", code: "#REF!" });
    await commit(book, "shrink-spill-reference", set("A1", 1));
    await replica.replay(entries[0]!);
    expect(cell(replica.session, "report", "A1").result).toEqual({ status: "value", value: 11 });
    expect(cell(book, "report", "E1").result).toEqual({ status: "value", value: null });
    await commit(book, "block-spill-reference", set("B2", 99), set("A1", 3));
    expect(cell(book, "data", "B1").result).toEqual({ status: "error", code: "#SPILL!" });
    expect(cell(book, "report", "A1").result).toEqual({ status: "error", code: "#REF!" });
    await book.undo("undo-blocker");
    await book.undo("undo-reference-shrink");
    for (const entry of entries.slice(1)) await replica.replay(entry);
    expect(cell(replica.session, "report", "A1").result).toEqual({ status: "value", value: 36 });
  } finally { await book.close(); await replica.session.close(); }
});

it("keeps dynamic definitions and regular formulas bound to a relocated source", async () => {
  const { session: book } = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  const source = parseWorkbookRange("data", "B1");
  try {
    await commit(book, "define-output",
      { name: "defineWorkbookName", target: source, params: { id: "array-name", name: "结果区", spill: true } },
      { name: "defineWorkbookName", target: source, params: { id: "letter-name", name: "B", scopeSheetId: "data", value: 4 } },
      { name: "setCells", target: parseWorkbookRange("data", "D5"), params: { formula: "=SUM(B$1#)" } },
      { name: "setCells", target: parseWorkbookRange("report", "G1"), params: { formula: "=结果区" } },
      { name: "setCells", target: parseWorkbookRange("report", "H2"), params: { formula: "=SUM(G1#)" } },
      { name: "setCells", target: parseWorkbookRange("report", "H1"), params: { formula: "=SUM(结果区)" } });
    expect(cell(book, "report", "H1").result).toEqual({ status: "value", value: 36 });
    expect(cell(book, "report", "H2").result).toEqual({ status: "value", value: 36 });
    expect(cell(book, "data", "D5").result).toEqual({ status: "value", value: 36 });
    expect(await book.traceFormula(parseWorkbookRange("report", "H1"), { direction: "precedents" })).toMatchObject({ ranges: [source] });
    await commit(book, "shrink-named-result", set("A1", 1));
    expect(cell(book, "report", "H2").result).toEqual({ status: "value", value: 11 });
    await commit(book, "delete-anchor-cell", { name: "deleteCells", target: source, params: { direction: "up" } });
    expect(cell(book, "report", "A1")).toMatchObject({ input: { formula: "=SUM(#REF!)" }, result: { code: "#REF!" } });
    expect(book.definedNames()[0]?.target).toEqual({ kind: "error" });
    await book.undo("restore-anchor-cell");
    expect(cell(book, "report", "A1").result).toEqual({ status: "value", value: 11 });
    await book.undo("restore-named-result");
    await commit(book, "rename", { name: "renameWorksheet", target: source, params: { name: "新来源" } });
    await commit(book, "insert-rows", { name: "insertRows", target: source, params: { position: "before" } });
    expect(book.definedNames()[0]?.target).toEqual({ kind: "range", range: parseWorkbookRange("data", "B2"), spill: true });
    expect(cell(book, "report", "A1")).toMatchObject({ input: { formula: "=SUM('新来源'!$B$2#)" }, result: { value: 36 } });
    expect(cell(book, "report", "H1").result).toEqual({ status: "value", value: 36 });
    expect(cell(book, "data", "D6").input).toEqual({ kind: "formula", formula: "=SUM(B$2#)" });
    await commit(book, "remove-source", set("B2", null));
    expect(cell(book, "report", "H1").result).toEqual({ status: "error", code: "#REF!" });
    await book.undo("restore-source");
    expect(cell(book, "report", "H1").result).toEqual({ status: "value", value: 36 });
    const calc = await openUniverWorkbookCalculation(snapshot);
    try {
      expect(calc.translate("=SUM(B1#)", 2, 1)).toBe("=SUM(C3#)");
      expect(calc.translate("=SUM(B1#)", -1, 0)).toBe("=SUM(#REF!)");
    } finally { calc.close(); }
  } finally { await book.close(); }
});

it("resolves a retained array in manual mode until the source is explicitly recalculated", async () => {
  const { session: book } = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  try {
    await commit(book, "manual", { name: "setWorkbookCalculationMode", target: "workbook", params: { mode: "manual" } });
    await commit(book, "change-manual-input", set("A1", 1));
    expect(book.calculationPending()).toBe(true);
    await commit(book, "add-manual-consumer", { name: "setCells", target: parseWorkbookRange("report", "H1"),
      params: { formula: "=SUM('来源''明细'!B1#)" } });
    expect(cell(book, "report", "H1").result).toEqual({ status: "value", value: 36 });
    await commit(book, "manual-recalculate", { name: "recalculate", target: "workbook", params: {} });
    expect(cell(book, "report", "H1").result).toEqual({ status: "value", value: 11 });
    expect(book.calculationPending()).toBe(false);
  } finally { await book.close(); }
});
