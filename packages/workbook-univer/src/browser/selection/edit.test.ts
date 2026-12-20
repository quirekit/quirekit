import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { captureGridVisibleSelection } from "./edit";

const sheetId = "ledger";
const source: WorkbookSnapshot = { id: "visible", revision: 0, version: 1, name: "Ledger", sheets: [{
  id: sheetId, name: "Orders", dimensions: { columns: [{ first: 1, last: 1, hidden: true }], rows: [] },
  cells: Array.from({ length: 501 }, (_, row) => [0, 1, 2].map(column => ({
    row, column, input: { kind: "value" as const, value: row * 3 + column }
  }))).flat()
}] };
const range = parseWorkbookRange(sheetId, "A1:C501");
const filter = Array.from({ length: 250 }, (_, i) => 2 * i + 1);

it("clears and formats hundreds of disjoint records without requiring permission to write the gaps", async () => {
  let locked = false;
  const book = await openWorkbook(source, { authorizeWrite: ranges => ranges.every(area => area.startRow === area.endRow
    && area.startColumn === area.endColumn && area.startColumn !== 1 && area.startRow % 2 === 0 && (!locked || area.startRow !== 500)) });
  try {
    const selected = captureGridVisibleSelection(book, { range }, filter);
    const format = selected.commands({ name: "setCellFormat", params: { bold: true, horizontal: "center" } });
    const clear = selected.commands({ name: "clearCells", params: {} });
    expect(format).toHaveLength(1);
    expect(clear).toHaveLength(1);
    const cell = { sheetId, row: 250, column: 0 };
    const hidden = { ...cell, column: 1 };
    await book.commit(book.prepare({ operationId: "style", baseRevision: 0, commands: format }).id);
    expect(book.readSelectionFont(range, filter)?.bold).toBe(true);
    expect(book.readAlignment(range, filter).horizontal).toBe("center");
    expect(book.readFormat(hidden).bold).toBeUndefined();
    expect(book.readFormat({ ...cell, row: 251 }).bold).toBeUndefined();
    locked = true;
    expect(() => book.prepare({ operationId: "denied", baseRevision: 1, commands: clear })).toThrow(/permission/u);
    expect(book.revision).toBe(1);
    expect(book.readCell(cell).input).toEqual({ kind: "value", value: 750 });
    locked = false;
    const candidate = book.prepare({ operationId: "clear", baseRevision: 1, commands: clear });
    expect(candidate.changedCells).toBe(502);
    await book.commit(candidate.id);
    expect(book.readCell(cell).input).toBeNull();
    expect(book.readFormat(cell).bold).toBe(true);
    expect(book.readCell(hidden).input).toEqual({ kind: "value", value: 751 });
    expect(book.readCell({ ...cell, row: 251 }).input).toEqual({ kind: "value", value: 753 });
    await book.undo("undo");
    expect(book.readCell(cell).input).toEqual({ kind: "value", value: 750 });
    await book.redo("redo");
    expect(book.readCell(cell).input).toBeNull();
  } finally { await book.close(); }
});

it("deduplicates overlapping areas before the visibility split and bounds geometric edits", async () => {
  const book = await openWorkbook(source);
  try {
    const range = parseWorkbookRange(sheetId, "A1:B4");
    const selection = { range, ranges: [range, parseWorkbookRange(sheetId, "B2:C5")] };
    const target = captureGridVisibleSelection(book, selection, [2]);
    const commands = target.commands({ name: "clearCells", params: {} });
    expect(book.prepare({ operationId: "overlap", baseRevision: 0, commands }).changedCells).toBe(6);
    expect(captureGridVisibleSelection(book, { range: parseWorkbookRange(sheetId, "B1:B3") }, []).ranges).toEqual([]);
    expect(() => captureGridVisibleSelection(book, { range: parseWorkbookRange(sheetId, "A1:XFD1048576") }, [])).toThrow(/10 万/u);
    const many = captureGridVisibleSelection(book, { range: parseWorkbookRange(sheetId, "A1:C501") }, filter);
    expect(() => many.commands({ name: "setRangeBorders", params: { placement: "all", border: null } })).toThrow(/区域过多/u);
    expect(() => many.commands({ name: "setCellFormat", params: { horizontal: "center", indent: 2 } })).toThrow(/indentation/u);
    expect(book.revision).toBe(0);
  } finally { await book.close(); }
});
