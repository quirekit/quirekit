import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../index";

const sheetId = "orders";
const source: WorkbookSnapshot = { version: 1, revision: 0, name: "账单", id: "ledger", sheets: [{
  id: sheetId, name: "订单", cells: Array.from({ length: 502 }, (_, row) => ({
    row, column: 0, input: { kind: "value" as const, value: "待确认" }
  }))
}] };
const interval = parseWorkbookRange(sheetId, "A2:A502");
const selected = Array.from({ length: 251 }, (_, index) => "A" + (index * 2 + 2));

it("searches only the union of overlapping and disjoint areas once in worksheet order", async () => {
  const book = await openWorkbook(source);
  try {
    const areas = ["A501:A502", "A2:A4", "A3:A4", "A4:A5"].map(a1 => parseWorkbookRange(sheetId, a1));
    const formatted: number[] = [];
    const { matches } = book.findCells(areas, { query: "确认" }, ({ row }) => {
      formatted.push(row);
      return "待确认";
    });
    expect(matches.map(cell => cell.address.row)).toEqual([1, 2, 3, 4, 500, 501]);
    expect(formatted.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 500, 501]);
  } finally { await book.close(); }
});

it("replaces hundreds of non-contiguous records in one command without touching unselected protected gaps", async () => {
  const book = await openWorkbook(source, { authorizeWrite: ranges => ranges.every(range =>
    range.startRow === range.endRow && range.startRow % 2 === 1 && range.endColumn === 0) });
  const params = { query: "待", replacement: "已", onlyCells: selected };
  try {
    const candidate = book.prepare({ operationId: "review", baseRevision: 0, commands: [
      { name: "replaceMatchingCells", target: interval, params }
    ] });
    expect(candidate.changedCells).toBe(251);
    await book.commit(candidate.id);
    expect(book.findCells([interval], { query: "已确认" }).matches).toHaveLength(251);
    expect(book.findCells([interval], { query: "待确认" }).matches).toHaveLength(250);
    await book.undo("undo");
    expect(book.findCells([interval], { query: "已确认" }).matches).toHaveLength(0);
    await book.redo("redo");
    expect(book.readCell({ sheetId, row: 2, column: 0 }).input).toEqual({ kind: "value", value: "待确认" });
  } finally { await book.close(); }
});

it("rejects empty, duplicate, rectangular, out-of-range and protected replacement targets atomically", async () => {
  const book = await openWorkbook(source, { authorizeWrite: ranges => ranges.every(range => range.startRow !== 2) });
  try {
    for (const onlyCells of [[], ["A2", "a2"], ["A2:A5"], ["A1"], ["B2"], ["A2", "A3"]]) {
      expect(() => book.prepare({ operationId: "reject-" + onlyCells.join("-"), baseRevision: 0, commands: [
        { name: "replaceMatchingCells", target: interval, params: { query: "待", replacement: "已", onlyCells } }
      ] })).toThrow();
      expect(book.revision).toBe(0);
      expect(book.history().undo).toBe(false);
    }
  } finally { await book.close(); }
});

it("honors imported hidden dimensions, unhides and history without expanding a whole column", async () => {
  const book = await openWorkbook(source, { appearance: { styles: [], sheets: new Map([[sheetId, {
    rows: new Map([[2, { hidden: true }]]), columns: [{ first: 2, last: 2, hidden: true }],
    merges: [], cellStyles: {}, showGridlines: true
  }]]) } });
  const column = parseWorkbookRange(sheetId, "A1:A1048576");
  const row = parseWorkbookRange(sheetId, "A1:C1");
  const point = parseWorkbookRange(sheetId, "C3");
  try {
    expect(book.hasHiddenDimensions(column)).toBe(true);
    expect(book.hasHiddenDimensions(row)).toBe(true);
    expect(book.hasHiddenDimensions(parseWorkbookRange(sheetId, "A1:B2"))).toBe(false);
    const candidate = book.prepare({ operationId: "show", baseRevision: 0, commands: [
      { name: "setWorksheetDimension", target: point, params: { axis: "row", hidden: false } },
      { name: "setWorksheetDimension", target: point, params: { axis: "column", hidden: false } }
    ] });
    await book.commit(candidate.id);
    expect(book.hasHiddenDimensions(column)).toBe(false);
    expect(book.hasHiddenDimensions(row)).toBe(false);
    await book.undo("undo-show");
    expect(book.hasHiddenDimensions(point)).toBe(true);
  } finally { await book.close(); }
});
