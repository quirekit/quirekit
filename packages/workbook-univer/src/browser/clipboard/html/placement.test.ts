// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { copyGridClipboard } from "../payload";
import { markGridNativeClipboard } from "../native-copy";
import { planGridClipboardPaste } from "../plan";
import { readClipboardTable } from "./read";

it("places only visible rows and rechecks all of them before writing multiline cells and formatting", async () => {
  let writable = true;
  const book = await openWorkbook({ version: 1, id: "book", name: "Orders", revision: 0, sheets: [
    { id: "s", name: "Orders", cells: [{ row: 1, column: 0, input: { kind: "value", value: "Hidden" } }] }
  ] }, { authorizeWrite: scopes => writable || scopes.every(area => area.endRow < 2) });
  const range = parseWorkbookRange("s", "A1:A3");
  const first = { sheetId: "s", row: 0, column: 0 }, last = { ...first, row: 2 };
  try {
    const table = readClipboardTable(document, "<table><tr><td>007</td></tr><tr><td>A<br>B</td></tr></table>");
    const commands = planGridClipboardPaste("paste-visible", "", table!, book, range, undefined, [1]);
    const edit = book.prepare({ operationId: "visible", baseRevision: 0, commands });
    writable = false;
    await expect(book.commit(edit.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(0);
    expect(book.readCell(first).input).toBeNull();
    expect(book.readFormat(last).wrap).toBeUndefined();
    writable = true;
    await book.commit(book.prepare({ operationId: "retry", baseRevision: 0, commands }).id);
    expect(book.readRange(range).cells.map(cell => cell.input)).toMatchObject([{ value: "007" }, { value: "Hidden" }, { value: "A\nB" }]);
    expect(book.readFormat(last).wrap).toBe(true);
    expect(book.readFormat(first).wrap).toBeUndefined();
  } finally { await book.close(); }
});

it("transposes a multiline table, honours explicit alignment and does not change styles for values only", async () => {
  const book = await openWorkbook({ version: 1, id: "book", name: "Orders", revision: 0, sheets: [
    { id: "s", name: "Orders", cells: [], formats: [
      { row: 0, column: 0, format: { wrap: false } }, { row: 1, column: 0, format: { shrinkToFit: true } }
    ] }
  ] });
  try {
    const table = readClipboardTable(document, "<table><tr><td>A<br>B</td><td>C<br>D</td><td>E<br>F</td></tr></table>");
    const start = parseWorkbookRange("s", "A1");
    const commands = planGridClipboardPaste("paste-transpose", "", table!, book, start);
    await book.commit(book.prepare({ operationId: "transpose", baseRevision: 0, commands }).id);
    expect(book.readFormat({ sheetId: "s", row: 0, column: 0 }).wrap).toBe(false);
    expect(book.readFormat({ sheetId: "s", row: 1, column: 0 }).shrinkToFit).toBe(true);
    expect(book.readFormat({ sheetId: "s", row: 2, column: 0 }).wrap).toBe(true);
    const values = planGridClipboardPaste("paste-values", "", table!, book, start);
    expect(values[0]!.params).not.toHaveProperty("formats");
  } finally { await book.close(); }
});

it("keeps literal spacing, text numbers and apostrophes in the public HTML representation", async () => {
  const values = ["  A\tB  ", "123", "'001", "=1+2"];
  const book = await openWorkbook({ version: 1, id: "book", name: "Orders", revision: 0, sheets: [
    { id: "s", name: "Orders", cells: values.map((value, column) => ({ row: 0, column, input: { kind: "value", value } })) }
  ] });
  try {
    const html = markGridNativeClipboard(document, copyGridClipboard([parseWorkbookRange("s", "A1:D1")], book, 10));
    const table = readClipboardTable(document, html);
    const target = parseWorkbookRange("s", "A2:D2");
    const commands = planGridClipboardPaste("paste", "", table!, book, target);
    await book.commit(book.prepare({ operationId: "public", baseRevision: 0, commands }).id);
    expect(book.readRange(target).cells.map(cell => cell.input)).toEqual(values.map(value => ({ kind: "value", value })));
  } finally { await book.close(); }
});
