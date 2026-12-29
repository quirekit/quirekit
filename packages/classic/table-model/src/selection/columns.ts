import type { WordTableMap, WordTableSemanticCellRef } from "../map";

/**
 * Returns whole cells owned by a column band in source order. A shared heading
 * cannot identify either endpoint of a single column or extend its coverage.
 *
 * @param map - Current table grid.
 * @param startColumn - First logical column.
 * @param columnSpan - Number of contiguous columns.
 * @returns Semantic origins wholly inside the band, including vertical merges.
 */
export function wordTableColumnSelectionCells(
  map: WordTableMap,
  startColumn: number,
  columnSpan = 1
): readonly WordTableSemanticCellRef[] {
  return map.cellsInRect({ startColumn, columnSpan, startRow: 0, rowSpan: map.height, wholeCellsOnly: true });
}
