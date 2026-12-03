import { openWorkbookJournal, parseWorkbookRange, type WorkbookJournalEntry, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const sheetId = "data";
const snapshot: WorkbookSnapshot = { version: 1, id: "spill-book", name: "动态结果", revision: 0, sheets: [
  { id: sheetId, name: "数据", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 3 } },
    { row: 0, column: 5, input: { kind: "formula", formula: "=SUM(B1:C3)" } },
    { row: 0, column: 6, input: { kind: "formula", formula: "=RAND()+F1" } }
  ] },
  { id: "report", name: "报告", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "='数据'!C2*2" } }
  ] }
] };

/** @param book - Current workbook. @param address - Single cell in the data sheet. @returns Its authored input and value. */
function cell(book: Pick<WorkbookSession, "readCell">, address: string) {
  const { startRow: row, startColumn: column } = parseWorkbookRange(sheetId, address);
  return book.readCell({ sheetId, row, column });
}

/** @param book - Current workbook. @param id - Unique operation. @param address - Destination. @param params - Single-cell input. */
async function edit(book: WorkbookSession, id: string, address: string, params: { formula: string } | { value: number | null }) {
  return book.commit(book.prepare({ operationId: id, baseRevision: book.revision, commands: [
    { name: "setCells", target: parseWorkbookRange(sheetId, address), params }
  ] }).id);
}

it("freezes complete formula results including spill cells and leaves unresolved or partial results editable as formulas", async () => {
  const log: WorkbookJournalEntry[] = [];
  let protectedResult = false;
  const authority = await openWorkbookJournal(snapshot, {
    calculation: openUniverWorkbookCalculation, persist(entry) { log.push(entry); },
    authorizeWrite: scopes => !protectedResult || scopes.every(range => range.endRow < 1 || range.startRow > 1
      || range.endColumn < 2 || range.startColumn > 2)
  });
  const replica = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  const book = authority.session;
  try {
    const expressions = [
      ["B1", "=SEQUENCE(2,2,7)"], ["E1", '="0012"'], ["E2", "=1=1"], ["E3", '=""'],
      ["E4", '="=2+3"'], ["E5", "=1/0"], ["E6", "=DATE(2026,1,2)"]
    ];
    const seed = book.prepare({ operationId: "freeze-inputs", baseRevision: 0, commands: [
      ...expressions.map(([address, formula]) => ({ name: "setCells", target: parseWorkbookRange(sheetId, address!), params: { formula } })),
      { name: "setCellFormat", target: parseWorkbookRange(sheetId, "E6"), params: { numberFormat: "yyyy-mm-dd" } }
    ] });
    await book.commit(seed.id);
    await replica.replay(log[0]!);
    const action = { kind: "convertFormulasToValues", options: {} } as const;
    expect(book.previewDataCleanup(parseWorkbookRange(sheetId, "C2"), action)).toMatchObject({
      changedCells: 0, skipped: { partialSpills: 1 }
    });
    const target = parseWorkbookRange(sheetId, "B1:E6");
    expect(book.previewDataCleanup(target, action)).toMatchObject({ changedCells: 9, convertedFormulas: 6, skipped: { errors: 1 } });
    const candidate = book.prepare({ operationId: "freeze-results", baseRevision: 1, commands: [{ name: action.kind, target, params: {} }] });
    protectedResult = true;
    await expect(book.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(1);
    expect(cell(book, "B1").input).toEqual({ kind: "formula", formula: "=SEQUENCE(2,2,7)" });
    protectedResult = false;
    await book.commit(candidate.id);
    for (const [address, value] of [["B1", 7], ["C1", 8], ["B2", 9], ["C2", 10],
      ["E1", "0012"], ["E2", true], ["E3", ""], ["E4", "=2+3"], ["E6", 46024]] as const) {
      expect(cell(book, address)).toMatchObject({ input: { kind: "value", value }, result: { status: "value", value } });
    }
    expect(book.formulaSpills()).toHaveLength(0);
    expect(book.readFormat({ sheetId, row: 5, column: 4 }).numberFormat).toBe("yyyy-mm-dd");
    expect(cell(book, "E5")).toMatchObject({ input: { kind: "formula", formula: "=1/0" }, result: { status: "error", code: "#DIV/0!" } });
    expect(cell(book, "F1").result).toEqual({ status: "value", value: 34 });
    await replica.replay(log[1]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    await book.undo("restore-calculations");
    await replica.replay(log[2]!);
    expect(cell(replica.session, "B1").input).toEqual({ kind: "formula", formula: "=SEQUENCE(2,2,7)" });
    expect(cell(replica.session, "C2").spill).toEqual(parseWorkbookRange(sheetId, "B1:C2"));
    expect(cell(replica.session, "E3").input).toEqual({ kind: "formula", formula: '=""' });
  } finally {
    await book.close();
    await replica.session.close();
  }
});

it("publishes a single authored formula and all of its results through reads, history and replay", async () => {
  const log: WorkbookJournalEntry[] = [];
  const authority = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation, persist(entry) { log.push(entry); } });
  const replica = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  const book = authority.session;
  try {
    const stage = authority.beginStagedEdit({ operationId: "sequence", baseRevision: 0 });
    await stage.append([{ name: "setCells", target: parseWorkbookRange(sheetId, "B1"), params: { formula: "=SEQUENCE(A1,2,11)" } }]);
    expect(stage.inspect(view => cell(view, "C2"))).toMatchObject({ input: null, result: { status: "value", value: 14 },
      spill: parseWorkbookRange(sheetId, "B1:C3") });
    expect(cell(book, "C2").result).toEqual({ status: "value", value: null });
    await book.commit(stage.prepare().candidate.id);
    expect(cell(book, "C2").result).toEqual({ status: "value", value: 14 });
    expect(cell(book, "F1").result).toEqual({ status: "value", value: 81 });
    expect(book.readCell({ sheetId: "report", row: 0, column: 0 }).result).toEqual({ status: "value", value: 28 });
    expect(book.snapshot().sheets[0]!.cells.some(({ row, column }) => row === 1 && column === 2)).toBe(false);
    await replica.replay(log[0]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    await expect(edit(book, "overwrite-child", "C2", { value: 100 })).rejects.toMatchObject({ code: "command-unavailable" });

    await edit(book, "shrink", "A1", { value: 1 });
    expect(cell(book, "B3").result).toEqual({ status: "value", value: null });
    expect(cell(book, "F1").result).toEqual({ status: "value", value: 23 });
    await replica.replay(log[1]!);
    expect(cell(replica.session, "C2")).toEqual(cell(book, "C2"));
    await book.undo("undo-shrink");
    await replica.replay(log[2]!);
    expect(cell(replica.session, "C3")).toMatchObject({ input: null, result: { value: 16 } });
    await edit(book, "remove-last-array", "B1", { value: null });
    await replica.replay(log[3]!);
    expect(book.formulaSpills()).toEqual([]);
    expect(cell(replica.session, "G1").result).toEqual(cell(book, "G1").result);
    await book.undo("undo-remove-last-array");
    await replica.replay(log[4]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    await book.undo("undo-formula");
    await replica.replay(log[5]!);
    expect(cell(replica.session, "C1").result).toEqual({ status: "value", value: null });
  } finally {
    await book.close();
    await replica.session.close();
  }
});

it("keeps authored values that block a spill and expands when the blocker is removed", async () => {
  const { session: book } = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  try {
    await expect(edit(book, "block", "C2", { value: 99 })).resolves.toMatchObject({ revision: 1 });
    await expect(edit(book, "sequence-blocked", "B1", { formula: "=SEQUENCE(A1,2,11)" })).resolves.toMatchObject({ revision: 2 });
    expect(cell(book, "B1").result).toEqual({ status: "error", code: "#SPILL!" });
    expect(cell(book, "C2")).toMatchObject({ input: { value: 99 }, result: { value: 99 } });
    expect(cell(book, "C1").result).toEqual({ status: "value", value: null });
    await expect(edit(book, "remove-blocker", "C2", { value: null })).resolves.toMatchObject({ revision: 3 });
    expect(cell(book, "C2")).toMatchObject({ input: null, result: { value: 14 } });
    await book.undo("undo-remove-blocker");
    expect(cell(book, "B1").result).toEqual({ status: "error", code: "#SPILL!" });
    expect(cell(book, "C2").result).toEqual({ status: "value", value: 99 });
  } finally { await book.close(); }
});

it("validates inputs against the same candidate's cross-sheet dynamic range and name", async () => {
  const { session: book } = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  const report = (a1: string) => parseWorkbookRange("report", a1);
  const direct = { sheetId: "report", row: 1, column: 3 };
  const named = { ...direct, column: 4 };
  const anchor = parseWorkbookRange(sheetId, "B1");
  try {
    await book.commit(book.prepare({ operationId: "dynamic-lists", baseRevision: book.revision, commands: [
      { name: "setCells", target: anchor, params: { formula: "=SEQUENCE(A1,1,10,10)" } },
      { name: "defineWorkbookName", target: anchor, params: { name: "Values", id: "options", spill: true } },
      { name: "setDataValidation", target: report("D2"), params: { type: "list", alert: { level: "stop" },
        source: { kind: "range", sheetId, a1: "B1", spill: true } } },
      { name: "setDataValidation", target: report("E2"), params: { type: "list", alert: { level: "stop" },
        source: { kind: "name", name: "Values" } } },
      { name: "setCells", target: report("D2"), params: { value: 30 } },
      { name: "setCells", target: report("E2"), params: { value: 20 } }
    ] }).id);
    expect(book.validationAt(direct)?.options).toEqual([10, 20, 30]);
    expect(book.validationAt(named)?.options).toEqual([10, 20, 30]);
    await edit(book, "short-list", "A1", { value: 1 });
    expect(book.validationAt(named)?.options).toEqual([10]);
    const retired = book.prepare({ operationId: "retired-option", baseRevision: book.revision, commands: [
      { name: "setCells", target: report("E2"), params: { value: 30 } }
    ] });
    await expect(book.commit(retired.id)).rejects.toMatchObject({ code: "validation-blocked" });
    expect(book.readCell(named).result).toEqual({ status: "value", value: 20 });
    await book.undo("restore-list-size");
    expect(book.validationAt(named)?.options).toEqual([10, 20, 30]);
    await edit(book, "two-dimensional-list", "B1", { formula: "=SEQUENCE(3,2,10,10)" });
    expect(book.validationAt(direct)?.options).toEqual([]);
    expect(book.validationAt(named)?.options).toEqual([]);
    await book.undo("restore-list-shape");

    await book.commit(book.prepare({ operationId: "manual-lists", baseRevision: book.revision, commands: [
      { name: "setWorkbookCalculationMode", target: "workbook", params: { mode: "manual" } }
    ] }).id);
    await edit(book, "manual-source-size", "A1", { value: 2 });
    expect(book.calculationPending()).toBe(true);
    expect(book.validationAt(direct)?.options).toEqual([10, 20, 30]);
    await book.commit(book.prepare({ operationId: "recalculate-list", baseRevision: book.revision, commands: [
      { name: "recalculate", target: "workbook", params: { sheetId } }
    ] }).id);
    expect(book.validationAt(direct)?.options).toEqual([10, 20]);
  } finally { await book.close(); }
});

it("uses retained array children in manual mode and recalculates only the requested worksheet", async () => {
  const { session: book } = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  try {
    await edit(book, "sequence-for-manual", "B1", { formula: "=SEQUENCE(A1,2,11)" });
    await book.commit(book.prepare({ operationId: "manual-arrays", baseRevision: book.revision, commands: [
      { name: "setWorkbookCalculationMode", target: "workbook", params: { mode: "manual" } }
    ] }).id);
    await edit(book, "manual-input", "A1", { value: 1 });
    expect(book.calculationPending()).toBe(true);
    expect(cell(book, "C2").result).toEqual({ status: "value", value: 14 });
    await edit(book, "first-manual-formula", "H1", { formula: "=SUM(B1:C3)" });
    expect(cell(book, "H1").result).toEqual({ status: "value", value: 81 });
    await edit(book, "first-manual-array", "J1", { formula: "=SEQUENCE(1,2,20)" });
    expect(cell(book, "K1")).toMatchObject({ input: null, result: { value: 21 } });
    await book.commit(book.prepare({ operationId: "recalculate-arrays", baseRevision: book.revision, commands: [
      { name: "recalculate", target: "workbook", params: { sheetId } }
    ] }).id);
    expect(cell(book, "H1").result).toEqual({ status: "value", value: 23 });
    expect(cell(book, "C2").result).toEqual({ status: "value", value: null });
    expect(book.readCell({ sheetId: "report", row: 0, column: 0 }).result).toEqual({ status: "value", value: 28 });
    await book.undo("undo-scope");
    expect(cell(book, "C2")).toMatchObject({ input: null, result: { value: 14 } });
  } finally { await book.close(); }
});

it("retains the source for one result and rejects an output intersecting merged cells", async () => {
  const { session: book } = await openWorkbookJournal({ ...snapshot, sheets: [
    { ...snapshot.sheets[0]!, merges: [parseWorkbookRange(sheetId, "B2:C2")] }, snapshot.sheets[1]!
  ] }, { calculation: openUniverWorkbookCalculation });
  try {
    await expect(edit(book, "merge-conflict", "B1", { formula: "=SEQUENCE(2,2)" })).rejects.toMatchObject({ code: "command-unavailable" });
    expect(book.revision).toBe(0);
    const formula = "=SEQUENCE(A1-2)";
    await edit(book, "singleton", "B1", { formula });
    expect(cell(book, "B1")).toMatchObject({ input: { formula }, result: { value: 1 }, spill: parseWorkbookRange(sheetId, "B1") });
    expect(book.formulaFunctions("zh-CN").some(entry => entry.name === "FILTER")).toBe(true);
  } finally { await book.close(); }
});

it("updates a filtered report from its source and enforces permissions on the formula cell", async () => {
  let protectedFormula = false;
  const { session: book } = await openWorkbookJournal({ ...snapshot, sheets: [{ id: sheetId, name: "数据",
    cells: [12, 25, 5, 37].map((value, row) => ({ row, column: 0, input: { kind: "value", value } }))
  }] }, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: ranges => !protectedFormula || ranges.every(({ startColumn, endColumn }) => startColumn > 1 || endColumn < 1) });
  try {
    const formula = "=FILTER(A1:A4,A1:A4>20)";
    await edit(book, "filter-array", "B2", { formula });
    expect(cell(book, "B3")).toMatchObject({ input: null, result: { value: 37 } });
    protectedFormula = true;
    await expect(edit(book, "replace-protected-formula", "B2", { value: 100 })).rejects.toMatchObject({ code: "permission-denied" });
    await edit(book, "expand-filter", "A1", { value: 21 });
    expect(book.readRange(parseWorkbookRange(sheetId, "B2:B4")).cells.map(cell => cell.result)).toEqual([
      { status: "value", value: 21 }, { status: "value", value: 25 }, { status: "value", value: 37 }
    ]);
    expect(cell(book, "B2").input).toEqual({ kind: "formula", formula });
  } finally { await book.close(); }
});

it("guards derived cells in later steps of the same private draft", async () => {
  const authority = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  try {
    const stage = authority.beginStagedEdit({ operationId: "private-array-writes", baseRevision: 0 });
    await stage.append([{ name: "setCells", target: parseWorkbookRange(sheetId, "B1"), params: { formula: "=SEQUENCE(2,2)" } }]);
    expect(stage.inspect(view => cell(view, "C2").result)).toEqual({ status: "value", value: 4 });
    await expect(stage.append([{ name: "setCells", target: parseWorkbookRange(sheetId, "C2"), params: { value: 9 } }]))
      .rejects.toMatchObject({ code: "command-unavailable" });
    expect(authority.session.revision).toBe(0);
    expect(cell(authority.session, "C2").result).toEqual({ status: "value", value: null });
  } finally { await authority.session.close(); }
});

it("exports visible values from the same spill checkpoint used by the filter preview", async () => {
  const authority = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  const book = authority.session;
  try {
    const stage = authority.beginStagedEdit({ operationId: "filter-array-export", baseRevision: 0 });
    await stage.append([{ name: "setCells", target: parseWorkbookRange(sheetId, "B1"), params: { formula: "=SEQUENCE(3,1,11)" } }]);
    const target = parseWorkbookRange(sheetId, "B1:B3");
    const action = { kind: "exportFilterResults", options: { column: "B", mode: "rows" } } as const;
    expect(stage.inspect(view => view.previewTableAssembly(target, action)).outputs[0]?.sample).toEqual(
      [11, 12, 13].map(value => [{ status: "value", value }])
    );
    await stage.append([{ name: action.kind, target, params: action.options }]);
    const { candidate } = stage.prepare();
    expect(book.worksheets()).toHaveLength(2);
    await book.commit(candidate.id);
    const output = book.worksheets().find(({ name }) => name === "筛选结果")!;
    expect(book.readCell({ sheetId: output.id, row: 2, column: 0 }).input).toEqual({ kind: "value", value: 13 });
    expect(cell(book, "B3")).toMatchObject({ input: null, result: { value: 13 } });
  } finally { await book.close(); }
});
