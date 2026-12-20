import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../index";

const sheetId = "orders";
const source: WorkbookSnapshot = { version: 1, revision: 0, name: "Orders", id: "ledger", sheets: [
  { id: sheetId, name: "Orders", cells: [] }
] };
/** @param a1 - Address on the order sheet. @returns Canonical rectangle. */
function range(a1: string) { return parseWorkbookRange(sheetId, a1); }

it("reports only common visible font and alignment across imported, filtered, manual and grouped dimensions", async () => {
  const book = await openWorkbook(source, { appearance: {
    styles: [{}, { bold: true, horizontal: "right", indent: 2 }, { italic: true, vertical: "top" }],
    sheets: new Map([[sheetId, {
      rows: new Map([[0, { hidden: true, style: 2 }], [3, { style: 1 }]]),
      columns: [{ first: 0, last: 4, hidden: true, style: 2 }, { first: 1, last: 3, hidden: false, style: 1 }],
      merges: [], cellStyles: { 1: { 2: 2 }, 2: { 1: 2 } }, showGridlines: true
    }]])
  } });
  const target = range("A1:E5");
  const mask = [2];
  try {
    const axis = "column";
    await book.commit(book.prepare({ operationId: "fold", baseRevision: 0, commands: [
      { name: "groupWorksheetAxis", target: range("C1"), params: { axis } },
      { name: "setWorksheetGroupCollapsed", target: range("C1"), params: { axis, collapsed: true, level: 1 } },
      { name: "setWorksheetDimension", target: range("A5"), params: { axis: "row", hidden: true } },
      { name: "setCellFormat", target: range("D5"), params: { bold: false, vertical: "top" } }
    ] }).id);
    expect(book.readSelectionFont(target, mask)?.bold).toBe(true);
    expect(book.readAlignment(target, mask)).toEqual({ horizontal: "right", vertical: "bottom", indent: 2 });
    expect(book.readSelectionFont(target)?.bold).toBeUndefined();
    expect(book.readSelectionFont(range("A1:E1"))).toBeNull();
    expect(book.readSelectionFont(range("C2:C5"))).toBeNull();
    expect(book.readAlignment(range("C2"))).toEqual({ horizontal: "mixed", vertical: "mixed", indent: "mixed" });
    expect(book.visibleCellBands(target, mask)).toEqual({
      rows: [{ first: 1, last: 1 }, { first: 3, last: 3 }], columns: [{ first: 1, last: 1 }, { first: 3, last: 3 }]
    });
    await book.commit(book.prepare({ operationId: "show", baseRevision: book.revision, commands: [
      { name: "setWorksheetDimension", target: range("A1"), params: { axis: "row", hidden: false } },
      { name: "setWorksheetDimension", target: range("E1"), params: { axis, hidden: false } }
    ] }).id);
    expect(book.readSelectionFont(target, mask)?.bold).toBeUndefined();
    expect(book.readAlignment(target, mask).horizontal).toBe("mixed");
    await book.undo("undo");
    expect(book.readSelectionFont(target, mask)?.bold).toBe(true);
    await book.redo("redo");
    expect(book.visibleCellBands(target, mask).columns).toEqual([{ first: 1, last: 1 }, { first: 3, last: 4 }]);
  } finally { await book.close(); }
});

it("keeps whole-sheet visibility in intervals and combines overlapping filters with long hidden spans", async () => {
  const book = await openWorkbook({ ...source, sheets: [{ ...source.sheets[0]!, dimensions: {
    rows: [{ first: 2, last: 79998, hidden: true }], columns: [{ first: 0, last: 16382, hidden: true }]
  } }] });
  try {
    const entire = range("A1:XFD1048576");
    await book.commit(book.prepare({ operationId: "hide", baseRevision: 0, commands: [
      { name: "setCellFormat", target: range("XFD2"), params: { bold: true } },
      { name: "setCellFormat", target: range("XFD80000"), params: { bold: true } }
    ] }).id);
    const mask = [0, 2, 3, 6, 55];
    expect(book.visibleCellBands(entire, mask)).toEqual({
      rows: [{ first: 1, last: 1 }, { first: 79999, last: 1048575 }], columns: [{ first: 16383, last: 16383 }]
    });
    expect(book.readSelectionFont(range("A1:XFD80000"), mask)?.bold).toBe(true);
    expect(book.readSelectionFont(entire)?.bold).toBeUndefined();
  } finally { await book.close(); }
});
