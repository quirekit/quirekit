import type { QuireTableSource, QuireTableSourceCell } from "./types";

/** Semantic cells bucketed by their first source row, kept in source order. */
const cellsByStartRow = new WeakMap<QuireTableSource, ReadonlyMap<number, readonly QuireTableSourceCell[]>>();

const noCells: readonly QuireTableSourceCell[] = [];

/**
 * Reads the semantic cells that start in one source row.
 *
 * Row geometry and row heights query every row of a table, so the buckets are
 * built once per immutable source instead of filtering all cells per row.
 *
 * @param source - Normalized table source.
 * @param rowIndex - Source row index.
 * @returns Cells whose grid rectangle starts in the row, in source order.
 */
export function readQuireTableCellsStartingInRow(
  source: QuireTableSource,
  rowIndex: number
): readonly QuireTableSourceCell[] {
  let buckets = cellsByStartRow.get(source);
  if (buckets === undefined) {
    const next = new Map<number, QuireTableSourceCell[]>();
    for (const cell of source.semanticCells) {
      const bucket = next.get(cell.gridRect.startRow);
      if (bucket === undefined) next.set(cell.gridRect.startRow, [cell]);
      else bucket.push(cell);
    }
    buckets = next;
    cellsByStartRow.set(source, buckets);
  }
  return buckets.get(rowIndex) ?? noCells;
}
