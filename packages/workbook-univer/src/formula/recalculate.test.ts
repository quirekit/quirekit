import { openWorkbookJournal, parseWorkbookRange, type WorkbookAppearance, type WorkbookJournalEntry, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const totals = { sheetId: "totals", row: 0, column: 0 };
const totalsRandom = { sheetId: "totals", row: 0, column: 1 };
const totalsError = { sheetId: "totals", row: 0, column: 2 };
const totalsHasFormula = { sheetId: "totals", row: 0, column: 3 };
const totalsFormulaText = { sheetId: "totals", row: 0, column: 4 };
const source = { sheetId: "source", row: 0, column: 1 };
const sourceRandom = { sheetId: "source", row: 0, column: 2 };
const report = { sheetId: "report", row: 0, column: 0 };
const snapshot: WorkbookSnapshot = { version: 1, id: "recalculate", name: "跨表计算", revision: 0, sheets: [
  { id: "totals", name: "汇总", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "='来源'!B1+2" } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=RAND()" } },
    { row: 0, column: 2, input: { kind: "formula", formula: "='来源'!D1+1" } },
    { row: 0, column: 3, input: { kind: "formula", formula: "=ISFORMULA('来源'!B1)" } },
    { row: 0, column: 4, input: { kind: "formula", formula: "=FORMULATEXT('来源'!B1)" } }
  ] },
  { id: "source", name: "来源", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 30 } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=A1+1" } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=RAND()" } },
    { row: 0, column: 3, input: { kind: "formula", formula: "=1/0" } }
  ] },
  { id: "report", name: "报告", visibility: "hidden", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "='汇总'!A1+3" } }
  ] }
], formulaResults: [
  { ...totals, result: { status: "value", value: 22 } },
  { ...totalsRandom, result: { status: "value", value: 0.1 } },
  { ...totalsError, result: { status: "error", code: "#DIV/0!" } },
  { ...totalsHasFormula, result: { status: "value", value: false } },
  { ...totalsFormulaText, result: { status: "value", value: "old formula" } },
  { ...source, result: { status: "value", value: 21 } },
  { ...sourceRandom, result: { status: "value", value: 0.2 } },
  { ...sourceRandom, column: 3, result: { status: "error", code: "#DIV/0!" } },
  { ...report, result: { status: "value", value: 25 } }
] };

const appearance: WorkbookAppearance = { styles: [], sheets: new Map([["totals", {
  rows: new Map(), columns: [], merges: [], showGridlines: true, cellStyles: {},
  conditionalPreviews: [{ kind: "formula", id: "retained-formula", ranges: [parseWorkbookRange("totals", "A1:A2")], stopIfTrue: false,
    formula: "=AND(ISFORMULA('来源'!$B$1),'来源'!$C$1=0.2,A1=23)", style: { background: "#101199" } }]
}]]) };

it("publishes the selected sheet against retained values and replays the same scalar results and history", async () => {
  const log: WorkbookJournalEntry[] = [];
  const authority = await openWorkbookJournal(snapshot, {
    appearance, calculation: openUniverWorkbookCalculation, persist(entry) { log.push(entry); return undefined; }
  });
  const replica = await openWorkbookJournal(snapshot, { appearance, calculation: openUniverWorkbookCalculation });
  const book = authority.session;
  try {
    expect(book.readCell(totals).result).toEqual({ status: "value", value: 22 });
    expect(book.conditionalPreviewMatches("totals", "retained-formula")).toEqual({});
    const stage = authority.beginStagedEdit({ operationId: "calculate-totals", baseRevision: 0 });
    await stage.append([{ name: "recalculate", target: "workbook", params: { sheetId: "totals" } }]);
    const staged = stage.inspect(view => view.readCell(totalsRandom).result);
    expect(stage.inspect(view => view.readCell(totals).result)).toEqual({ status: "value", value: 23 });
    expect(book.readCell(totalsRandom).result).toEqual({ status: "value", value: 0.1 });
    const { candidate } = stage.prepare();
    expect(candidate.recalculation).toEqual({ sheetId: "totals", formulaCount: 5 });
    const receipt = await book.commit(candidate.id);
    expect(receipt).toMatchObject({ changedCells: 0, revision: 1, recalculation: candidate.recalculation });
    expect(book.readCell(totalsRandom).result).toEqual(staged);
    expect(book.readCell(totalsError).result).toEqual({ status: "error", code: "#DIV/0!" });
    expect(book.readCell(totalsHasFormula).result).toEqual({ status: "value", value: true });
    expect(book.readCell(totalsFormulaText).result).toEqual({ status: "value", value: "=A1+1" });
    expect(book.conditionalPreviewMatches("totals", "retained-formula")).toEqual({ 0: { 0: true } });
    expect(book.readCell(sourceRandom).result).toEqual({ status: "value", value: 0.2 });
    expect(book.readCell(report).result).toEqual({ status: "value", value: 25 });
    expect(await book.traceFormula(parseWorkbookRange("totals", "A1"), { direction: "precedents" }))
      .toMatchObject({ ranges: [parseWorkbookRange("source", "B1")] });
    await replica.replay(log[0]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    expect(replica.session.readCell(totalsRandom).result).toEqual(staged);
    await book.undo("undo-recalculation");
    expect(book.readCell(totalsRandom).result).toEqual({ status: "value", value: 0.1 });
    await replica.replay(log[1]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    await book.redo("redo-recalculation");
    expect(book.readCell(totalsRandom).result).toEqual(staged);
    await replica.replay(log[2]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());

    const full = book.prepare({ operationId: "calculate-all", baseRevision: book.revision, commands: [
      { name: "recalculate", target: "workbook", params: {} }
    ] });
    await book.commit(full.id);
    expect(book.readCell(source).result).toEqual({ status: "value", value: 31 });
    expect(book.readCell(totals).result).toEqual({ status: "value", value: 33 });
    expect(book.readCell(report).result).toEqual({ status: "value", value: 36 });
    const all = book.snapshot();
    await replica.replay(log[3]!);
    expect(replica.session.snapshot()).toEqual(all);
    const edited = book.prepare({ operationId: "change-source", baseRevision: book.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("source", "A1"), params: { value: 40 } }
    ] });
    await book.commit(edited.id);
    expect(book.snapshot().formulaResults).toBeUndefined();
    expect(book.readCell(totals).result).toEqual({ status: "value", value: 43 });
    await book.undo("undo-source");
    expect(book.snapshot().formulaResults).toEqual(all.formulaResults);
  } finally { await Promise.all([authority.session.close(), replica.session.close()]); }
});

it("authorizes the actual scope and drops the calculated results if that grant is withdrawn", async () => {
  let writable = true;
  let computed = false;
  const journal = await openWorkbookJournal(snapshot, {
    authorizeWrite: scopes => writable && scopes.every(scope => scope.sheetId === "totals"),
    async calculation(checkpoint, appearance) {
      const native = await openUniverWorkbookCalculation(checkpoint, appearance);
      return { ...native,
        /** @param source - Basis checkpoint. @param layout - Current selection layout. @param sheetId - Scoped worksheet. @returns Native results. */
        async recalculate(source, layout, sheetId) {
          const results = await native.recalculate!(source, layout, sheetId);
          computed = true;
          writable = false;
          return results;
        }
      };
    }
  });
  const book = journal.session;
  try {
    expect(() => book.prepare({ operationId: "recalculate-denied", baseRevision: 0, commands: [
      { name: "recalculate", target: "workbook", params: {} }
    ] })).toThrow(expect.objectContaining({ code: "permission-denied" }));
    const candidate = book.prepare({ operationId: "recalculate-revoked", baseRevision: 0, commands: [
      { name: "recalculate", target: "workbook", params: { sheetId: "totals" } }
    ] });
    await expect(book.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(computed).toBe(true);
    expect(book.revision).toBe(0);
    expect(book.snapshot().formulaResults).toEqual(snapshot.formulaResults);
  } finally { await book.close(); }
});
