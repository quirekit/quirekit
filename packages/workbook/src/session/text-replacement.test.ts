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
