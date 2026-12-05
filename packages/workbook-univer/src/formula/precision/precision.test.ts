import { defaultWorkbookCalculationSettings, openWorkbook, openWorkbookJournal, parseWorkbookRange,
  type WorkbookEdit, type WorkbookJournalEntry, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../../calculation";
import { roundUniverDisplayedNumber } from "./format";

const displayPrecision = { ...defaultWorkbookCalculationSettings, precisionAsDisplayed: true };

it.each([
  [1.235, "0.00", 1.24],
  [-1.235, "0.00", -1.24],
  [0.1234567, "0.00%", 0.1235],
  [12.436, '[$$-409]#,##0.00', 12.44],
  [1570.66, "#,##0,", 2000],
  [12356, "0.00E+00", 12400],
  [1.23456e-10, "0.00E+00", 1.23e-10],
  [1.275, "# ?/?", 1 + 2 / 7],
  [-1.29, "# ??/16", -1.3125],
  [-1.235, '0;[Red](0.00);"—";@', -1.24],
  [1.972, "[>=2]0.000;[<2]0.0", 2],
  [2.11234, "[>=2]0.000;[<2]0.0", 2.112],
  [51.234, '0.0";"', 51.2],
  [0.123456, "[<0]0.0", 0.123456],
  [1.23456789123456, "General", 1.23456789123456],
  [1.23456789123456, "@", 1.23456789123456],
  [45842.548391, "yyyy-mm-dd hh:mm", 45842.548391],
  [0.00123456, "[h]:mm:ss", 0.00123456]
] as const)("uses the displayed numeric result of %s in %s", (value, format, expected) => {
  expect(roundUniverDisplayedNumber(value, format)).toBe(expected);
});

const source: WorkbookSnapshot = {
  version: 1, id: "display-precision", name: "显示精度", revision: 0,
  sheets: [
    { id: "summary", name: "汇总", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "='来源'!B1*10" } }] },
    { id: "source", name: "来源",
      cells: [
        { row: 0, column: 0, input: { kind: "value", value: 1.2367 } },
        { row: 0, column: 1, input: { kind: "formula", formula: "=A1+0.3967" } },
        { row: 0, column: 2, input: { kind: "formula", formula: "=B1" } },
        { row: 0, column: 3, input: { kind: "formula", formula: "=G1:G2" } },
        { row: 0, column: 4, input: { kind: "formula", formula: "=D2*10" } },
        { row: 0, column: 6, input: { kind: "value", value: 1.2367 } },
        { row: 1, column: 6, input: { kind: "value", value: 2.3456 } }
      ],
      formats: [
        { row: 0, column: 0, format: { numberFormat: "0.00" } },
        { row: 0, column: 1, format: { numberFormat: "0.0" } },
        { row: 0, column: 2, format: { numberFormat: "0" } },
        { row: 0, column: 3, format: { numberFormat: "0.0" } },
        { row: 1, column: 3, format: { numberFormat: "0.00" } }
      ] }
  ]
};

it("opens an existing precision workbook and supplies formatted scalar and spill values to dependents", async () => {
  const workbook = await openWorkbook({ ...source, calculationSettings: displayPrecision }, { calculation: openUniverWorkbookCalculation });
  try {
    expect(workbook.readCell({ sheetId: "source", row: 0, column: 1 })).toMatchObject({
      input: { formula: "=A1+0.3967" }, result: { status: "value", value: 1.6 }
    });
    expect(workbook.readCell({ sheetId: "source", row: 0, column: 2 }).result).toEqual({ status: "value", value: 2 });
    expect(workbook.readCell({ sheetId: "summary", row: 0, column: 0 }).result).toEqual({ status: "value", value: 16 });
    expect(workbook.readCell({ sheetId: "source", row: 0, column: 3 }).result).toEqual({ status: "value", value: 1.2 });
    expect(workbook.readCell({ sheetId: "source", row: 1, column: 3 }).result).toEqual({ status: "value", value: 2.35 });
    expect(workbook.readCell({ sheetId: "source", row: 0, column: 4 }).result).toEqual({ status: "value", value: 23.5 });
    expect(workbook.snapshot().sheets[1]?.cells[0]?.input).toEqual({ kind: "value", value: 1.2367 });
  } finally { await workbook.close(); }
});

/** @param on - Whether to round at displayed precision. @returns The native workbook policy command. */
function setPrecision(on: boolean): WorkbookEdit["commands"][number] {
  return { name: "setWorkbookCalculationPrecision", target: "workbook", params: { precisionAsDisplayed: on } };
}

/** @param book - Authoritative workbook. @param operationId - Unique history identity.
 * @param commands - Workbook commands executed on its current revision. @returns Published receipt. */
function commit(book: WorkbookSession, operationId: string, ...commands: WorkbookEdit["commands"]) {
  return book.commit(book.prepare({ operationId, baseRevision: book.revision, commands }).id);
}

const literal = { sheetId: "source", row: 0, column: 0 };
const formula = { sheetId: "source", row: 0, column: 1 };
const total = { sheetId: "summary", row: 0, column: 0 };

it("publishes exact numeric edits, settings and dependent results through history and replay", async () => {
  const log: WorkbookJournalEntry[] = [];
  const authority = await openWorkbookJournal(source, { calculation: openUniverWorkbookCalculation,
    /** @param entry - Confirmed workbook operation. */
    persist(entry) { log.push(entry); return undefined; } });
  const replica = await openWorkbookJournal(source, { calculation: openUniverWorkbookCalculation });
  const book = authority.session;
  try {
    const original = book.snapshot();
    await commit(book, "round", setPrecision(true));
    const rounded = book.snapshot();
    expect(book.readCell(literal).input).toEqual({ kind: "value", value: 1.24 });
    expect(book.readCell(total).result).toEqual({ status: "value", value: 16 });
    await book.undo("undo-round");
    expect(book.snapshot()).toEqual({ ...original, revision: book.revision });
    await book.redo("redo-round");
    expect(book.snapshot()).toEqual({ ...rounded, revision: book.revision });

    await commit(book, "new-input", { name: "setCells", target: parseWorkbookRange("source", "A1"), params: { value: 1.219 } });
    expect(book.readCell(literal).input).toEqual({ kind: "value", value: 1.22 });
    await commit(book, "reformat", { name: "setCellFormat", target: parseWorkbookRange("source", "B1"), params: { numberFormat: "General" } });
    expect(book.readCell(formula)).toMatchObject({ input: { formula: "=A1+0.3967" }, result: { status: "value", value: 1.6167 } });
    expect(book.readCell(total).result).toMatchObject({ status: "value", value: expect.closeTo(16.167, 8) });
    await commit(book, "full-precision", setPrecision(false));
    expect(book.calculationSettings().precisionAsDisplayed).toBeUndefined();
    expect(book.readCell(literal).input).toEqual({ kind: "value", value: 1.22 });
    expect(book.readCell({ sheetId: "source", row: 0, column: 2 }).result).toEqual({ status: "value", value: 1.6167 });

    for (const entry of log) await replica.replay(entry);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
  } finally { await Promise.all([book.close(), replica.session.close()]); }
});

it("enforces whole-workbook permission and defers existing formulas in manual mode until recalculation", async () => {
  let allowed = false;
  const book = await openWorkbook(source, { calculation: openUniverWorkbookCalculation,
    /** @param scopes - Exact transaction scope. @returns Whether the current member can write all targets. */
    authorizeWrite: scopes => allowed || scopes.every(scope => scope.sheetId === "source") });
  try {
    expect(() => book.prepare({ operationId: "unauthorized", baseRevision: 0, commands: [setPrecision(true)] }))
      .toThrow(expect.objectContaining({ code: "permission-denied" }));
    expect(book.readCell(literal).input).toEqual({ kind: "value", value: 1.2367 });
    allowed = true;
    const cached = book.readCell(formula).result;
    await commit(book, "manual-precision", { name: "setWorkbookCalculationMode", target: "workbook", params: { mode: "manual" } }, setPrecision(true));
    expect(book.readCell(literal).input).toEqual({ kind: "value", value: 1.24 });
    expect(book.readCell(formula).result).toEqual(cached);
    expect(book.calculationPending()).toBe(true);
    await commit(book, "recalculate", { name: "recalculate", target: "workbook", params: {} });
    expect(book.readCell(formula).result).toEqual({ status: "value", value: 1.6 });
    expect(book.calculationPending()).toBe(false);
    await book.undo("undo-calculate");
    expect(book.readCell(formula).result).toEqual(cached);
    expect(book.calculationPending()).toBe(true);
  } finally { await book.close(); }
});
