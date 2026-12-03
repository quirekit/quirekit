import { openWorkbookJournal, parseWorkbookRange, type WorkbookAppearance, type WorkbookJournalEntry, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const formula = '=_wpsfn.WPSAI.TRANSLATE(A1,"英语")';
const result = { status: "value", value: "Pending Collection" } as const;
const translated = { sheetId: "orders", row: 0, column: 1 };
const total = { sheetId: "report", row: 0, column: 0 };
const appearance: WorkbookAppearance = { styles: [], sheets: new Map([["orders", {
  rows: new Map(), columns: [], merges: [], showGridlines: true, cellStyles: {}, conditionalPreviews: [{
    kind: "formula", id: "condition", stopIfTrue: false, ranges: [parseWorkbookRange("orders", "A1")],
    formula: '=AND(B1="Pending Collection",F1=3)', style: { background: "#68cba3" }
  }]
}]]) };
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "external-results", name: "Orders", sheets: [
  { id: "orders", name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "待回款" } },
    { row: 0, column: 1, input: { kind: "formula", formula, externalResult: result } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=FORMULATEXT(B1)" } },
    { row: 0, column: 3, input: { kind: "formula", formula: "=ISFORMULA(B1)" } },
    { row: 0, column: 4, input: { kind: "formula", formula: "=SEQUENCE(2,1,LEN(B1))" } },
    { row: 0, column: 5, input: { kind: "value", value: 2 } }
  ] },
  { id: "report", name: "Report", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "=LEN(Orders!B1)+Orders!F1" } }
  ] }
] };

it("uses the stored external result in formulas on every calculation path and replays edits and undo", async () => {
  const log: WorkbookJournalEntry[] = [];
  const authority = await openWorkbookJournal(seed, {
    appearance, calculation: openUniverWorkbookCalculation,
    /** @param entry - Published authoritative edit. */
    persist(entry) { log.push(entry); return undefined; }
  });
  const viewer = await openWorkbookJournal(seed, { appearance, calculation: openUniverWorkbookCalculation, authorizeWrite: () => false });
  const book = authority.session;
  /** @param operationId - Idempotency key. @param commands - Transaction batch. @returns The published revision. */
  function commit(operationId: string, ...commands: Parameters<typeof book.prepare>[0]["commands"]) {
    return book.commit(book.prepare({ operationId, baseRevision: book.revision, commands }).id);
  }
  /** Asserts that the engine keeps the authored expression and computes dependents from the stored scalar. */
  function expectProducerValue(): void {
    expect(book.readCell(translated)).toMatchObject({ input: { formula, externalResult: result }, result });
    expect(book.readCell({ ...translated, column: 2 }).result).toEqual({ status: "value", value: formula });
    expect(book.readCell({ ...translated, column: 3 }).result).toEqual({ status: "value", value: true });
    expect(book.readCell({ ...translated, row: 1, column: 4 }).result).toEqual({ status: "value", value: 19 });
  }
  try {
    expectProducerValue();
    expect(book.readCell(total).result).toEqual({ status: "value", value: 20 });
    expect(book.conditionalPreviewMatches("orders", "condition")).toEqual({});
    await commit("edit", { name: "setCells", target: parseWorkbookRange("orders", "A1"), params: { value: "settled" } },
      { name: "setCells", target: parseWorkbookRange("orders", "F1"), params: { value: 3 } });
    expectProducerValue();
    expect(book.readCell(total).result).toEqual({ status: "value", value: 21 });
    expect(book.conditionalPreviewMatches("orders", "condition")).toEqual({ 0: { 0: true } });

    await commit("sheet", { name: "recalculate", target: "workbook", params: { sheetId: "orders" } });
    expectProducerValue();
    await commit("all", { name: "recalculate", target: "workbook", params: {} });
    expectProducerValue();
    expect(book.readCell(total).result).toEqual({ status: "value", value: 21 });

    await commit("replace", { name: "setCells", target: parseWorkbookRange("orders", "B1"), params: { formula: "=UPPER(A1)" } });
    expect(book.readCell(translated).result).toEqual({ status: "value", value: "SETTLED" });
    expect(book.readCell(total).result).toEqual({ status: "value", value: 10 });
    await book.undo("restore-external");
    expectProducerValue();
    expect(book.readCell(total).result).toEqual({ status: "value", value: 21 });

    await commit("manual", { name: "setWorkbookCalculationMode", target: "workbook", params: { mode: "manual" } });
    await commit("manual-formula", { name: "setCells", target: parseWorkbookRange("report", "B1"), params: { formula: "=LEN(Orders!B1)" } });
    expectProducerValue();
    expect(book.readCell({ ...total, column: 1 }).result).toEqual({ status: "value", value: 18 });

    for (const entry of log) await viewer.replay(entry);
    expect(viewer.session.snapshot()).toEqual(book.snapshot());
    expect(viewer.session.readCell(translated).result).toEqual(result);
    expect(() => viewer.session.prepare({ operationId: "viewer-recalc", baseRevision: book.revision,
      commands: [{ name: "recalculate", target: "workbook", params: {} }] })).toThrow();
  } finally { await Promise.all([book.close(), viewer.session.close()]); }
});

it("distinguishes an external error from a string containing the same spelling", async () => {
  const calculation = await openUniverWorkbookCalculation({ ...seed, sheets: [{ id: "sample", name: "Sample", cells: [
    { row: 0, column: 1, input: { kind: "formula", formula, externalResult: { status: "error", code: "#VALUE!" } } },
    { row: 1, column: 1, input: { kind: "formula", formula, externalResult: { status: "value", value: "#VALUE!" } } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=ISERROR(B1)" } },
    { row: 1, column: 2, input: { kind: "formula", formula: "=ISTEXT(B2)" } }
  ] }] });
  try {
    expect(calculation.read({ sheetId: "sample", row: 0, column: 2 })).toEqual({ status: "value", value: true });
    expect(calculation.read({ sheetId: "sample", row: 1, column: 2 })).toEqual({ status: "value", value: true });
  } finally { calculation.close(); }
});
