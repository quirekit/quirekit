import { describe, expect, it } from "vitest";
import { usesQuireTableSeparatedBorders } from "./border/occupancy/lines";
import { readQuireTableCellsStartingInRow } from "./source-rows";
import type { QuireTableSource, QuireTableSourceCell } from "./types";

/**
 * Wraps an array so indexed element reads are counted.
 *
 * @param items - Array to observe.
 * @param counter - Mutable read counter.
 * @returns Proxy behaving like the array.
 */
function countReads<T>(items: readonly T[], counter: { reads: number }): readonly T[] {
  return new Proxy(items, {
    get(target, key, receiver) {
      if (typeof key === "string" && /^\d+$/.test(key)) counter.reads++;
      return Reflect.get(target, key, receiver);
    }
  });
}

/**
 * Creates a table source with a vertically merged cell in every third row.
 *
 * @param rowCount - Number of source rows.
 * @param columnCount - Number of columns.
 * @param counters - Read counters for cells and rows.
 * @returns Source carrying only the fields these helpers read.
 */
function createSource(rowCount: number, columnCount: number, counters: { cells: { reads: number }; rows: { reads: number } }): QuireTableSource {
  const cells: QuireTableSourceCell[] = [];
  for (let row = 0; row < rowCount; row++) {
    for (let column = 0; column < columnCount; column++) {
      if (column === 0 && row % 3 === 1) continue;
      const rowSpan = column === 0 && row % 3 === 0 ? 2 : 1;
      cells.push({ id: `c${row}-${column}`, gridRect: { startRow: row, rowSpan, startColumn: column, columnSpan: 1 } } as QuireTableSourceCell);
    }
  }
  const rows = Array.from({ length: rowCount }, (_, rowIndex) => ({ rowIndex, cellSpacing: null }));
  return {
    cellSpacing: null,
    semanticCells: countReads(cells, counters.cells),
    rows: countReads(rows, counters.rows)
  } as unknown as QuireTableSource;
}

describe("table source row lookups", () => {
  it("returns each row's starting cells in source order while reading every cell once", () => {
    const counters = { cells: { reads: 0 }, rows: { reads: 0 } };
    const source = createSource(90, 12, counters);
    const expected = (row: number) => [...source.semanticCells].filter((cell) => cell.gridRect.startRow === row);
    const baseline = counters.cells.reads;

    for (let row = 0; row < 90; row++) {
      const cells = readQuireTableCellsStartingInRow(source, row);
      expect(cells.map((cell) => cell.id)).toEqual(expected(row).map((cell) => cell.id));
    }
    counters.cells.reads = baseline;
    for (let row = 0; row < 90; row++) readQuireTableCellsStartingInRow(source, row);
    expect(counters.cells.reads).toBe(0);
  });

  it("decides separated borders once per source", () => {
    const counters = { cells: { reads: 0 }, rows: { reads: 0 } };
    const source = createSource(90, 12, counters);

    for (let call = 0; call < 500; call++) expect(usesQuireTableSeparatedBorders(source)).toBe(false);
    expect(counters.rows.reads).toBeLessThanOrEqual(90);
  });
});
