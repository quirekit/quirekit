import { expect, it } from "vitest";
import { parseWorkbookRange } from "../model/range";
import type { WorkbookSnapshot } from "../model/types";
import { openWorkbook } from "./session";

const value = "🧾 Reciept and paymant";
const source: WorkbookSnapshot = { version: 1, id: "proofing", name: "Receipts", revision: 0,
  sheets: [{ id: "records", name: "Records", cells: [
    { row: 0, column: 0, input: { kind: "value", value, textRuns: [
      { start: 3, end: 10, style: { bold: true } },
      { start: 11, end: 14, style: { italic: true } },
      { start: 15, end: 22, style: { underline: true } }
    ] } },
    { row: 0, column: 1, input: { kind: "value", value: "recieve" } }
  ] }]
};
const a = { sheetId: "records", row: 0, column: 0 };
const target = parseWorkbookRange("records", "A1");
const correction = { name: "replaceCellText", target, params: {
  replacements: [{ start: 3, before: "Reciept", after: "Receipts" }, { start: 15, before: "paymant", after: "payment" }]
} };

it("replaces exact text spans without changing the fonts between them", async () => {
  const workbook = await openWorkbook(source);
  try {
    const draft = workbook.prepare({ operationId: "correct", baseRevision: 0, commands: [correction] });
    expect(workbook.readCell(a).input).toEqual(source.sheets[0]!.cells[0]!.input);
    await workbook.commit(draft.id);
    expect(workbook.readCell(a).input).toEqual({ kind: "value", value: "🧾 Receipts and payment", textRuns: [
      { start: 3, end: 11, style: { bold: true } }, { start: 12, end: 15, style: { italic: true } },
      { start: 16, end: 23, style: { underline: true } }
    ] });
    await workbook.undo("undo");
    expect(workbook.readCell(a).input).toEqual(source.sheets[0]!.cells[0]!.input);
  } finally { await workbook.close(); }
});

it("rejects split characters, stale source text, overlap, and a denied cell atomically", async () => {
  const workbook = await openWorkbook(source, { authorizeWrite: ranges => ranges.every(range => range.endColumn === 0) });
  try {
    for (const replacements of [
      [{ start: 1, before: value[1], after: "x" }],
      [{ start: 3, before: "Receipt", after: "Receipts" }],
      [{ start: 3, before: "Reciept", after: "Receipt" }, { start: 4, before: "eciept", after: "eceipt" }]
    ]) {
      expect(() => workbook.prepare({ operationId: "invalid", baseRevision: 0,
        commands: [{ ...correction, params: { replacements } }] })).toThrow(/text|overlap|character/iu);
    }
    expect(() => workbook.prepare({ operationId: "denied", baseRevision: 0, commands: [correction,
      { ...correction, target: parseWorkbookRange("records", "B1"), params: {
        replacements: [{ start: 0, before: "recieve", after: "receive" }]
      } }] })).toThrow(/permission/iu);
    expect(workbook.snapshot()).toEqual(source);
  } finally { await workbook.close(); }
});

it("inserts reviewed breaks and enables wrapping in the same undoable cell edit", async () => {
  const workbook = await openWorkbook(source);
  try {
    const before = workbook.snapshot();
    const draft = workbook.prepare({ operationId: "line-breaks", baseRevision: 0, commands: [{
      name: "insertCellLineBreaks", target, params: { breaks: [{ after: "🧾 " }, { after: "and " }] }
    }] });
    expect(workbook.snapshot()).toEqual(before);
    await workbook.commit(draft.id);
    expect(workbook.readCell(a).input).toEqual({ kind: "value", value: "🧾 \nReciept and \npaymant", textRuns: [
      { start: 3, end: 11, style: { bold: true } }, { start: 12, end: 15, style: { italic: true } },
      { start: 16, end: 24, style: { underline: true } }
    ] });
    expect(workbook.readFormat(a)).toMatchObject({ wrap: true, shrinkToFit: false });
    await workbook.undo("undo-line-breaks");
    expect(workbook.snapshot().sheets).toEqual(before.sheets);
  } finally { await workbook.close(); }
});

it("rejects stale, ambiguous, and unsafe line breaks before publishing any cells", async () => {
  const workbook = await openWorkbook(source);
  try {
    const before = workbook.snapshot();
    for (const after of ["Receipt", "e", "Re", "paymant", "🧾".slice(0, 1)]) {
      expect(() => workbook.prepare({ operationId: "invalid-break", baseRevision: 0, commands: [{
        name: "insertCellLineBreaks", target, params: { breaks: [{ after }] }
      }] })).toThrow(/phrase|break/iu);
    }
    expect(() => workbook.prepare({ operationId: "identifier", baseRevision: 0, commands: [
      { name: "insertCellLineBreaks", target, params: { breaks: [{ after: "and " }] } },
      { name: "insertCellLineBreaks", target: parseWorkbookRange("records", "B1"), params: { breaks: [{ after: "re" }] } }
    ] })).toThrow(/identifier/iu);
    expect(workbook.snapshot()).toEqual(before);
  } finally { await workbook.close(); }
});

it("wraps a table body note and preserves the native heading and totals row", async () => {
  const sheet = source.sheets[0]!;
  const cells = ["Order notes and details", "Review the original order", "Totals and adjustments"];
  const workbook = await openWorkbook({ ...source, sheets: [{ ...sheet,
    cells: cells.map((value, row) => ({ row, column: 0, input: { kind: "value", value } })) }],
    structuredTables: [{ id: "notes", name: "OrderNotes", range: parseWorkbookRange(sheet.id, "A1:A3"),
      columns: [cells[0]!], header: true, totals: true, showFilter: false }] });
  try {
    /** @param address - Table cell. @param after - Exact break phrase. @returns A line break command for that cell. */
    const makeCommand = (address: string, after: string) => ({ name: "insertCellLineBreaks",
      target: parseWorkbookRange(sheet.id, address), params: { breaks: [{ after }] } });
    for (const command of [makeCommand("A1", "Order "), makeCommand("A3", "Totals ")]) {
      expect(() => workbook.prepare({ operationId: "blocked-wrap", baseRevision: 0, commands: [command] })).toThrow(/headers and totals/u);
    }
    const candidate = workbook.prepare({ operationId: "wrap-body", baseRevision: 0, commands: [makeCommand("A2", "Review ")] });
    await workbook.commit(candidate.id);
    expect(workbook.readRange(parseWorkbookRange(sheet.id, "A1:A3")).cells.map(cell => cell.input))
      .toEqual([cells[0], "Review \nthe original order", cells[2]].map(value => ({ kind: "value", value })));
    expect(workbook.snapshot().structuredTables?.[0]?.columns).toEqual([cells[0]]);
  } finally { await workbook.close(); }
});
