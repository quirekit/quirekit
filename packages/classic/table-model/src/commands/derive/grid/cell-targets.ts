import type { WordTableCellRangeOptions, WordTableMap } from "../../../map";
import { isRectInsideMap, rectContainsOnlyCells } from "./rect";

/**
 * Resolves cell edits once for both ordinary rectangles and column selections.
 * A vertical or legacy horizontal merge must update all its explicit members.
 *
 * @param map - Grid of the prepared table.
 * @param options - Requested extent and merge policy.
 * @returns Physical row and cell keys, or null for an invalid or empty target.
 */
export function resolveCellTargets(
  map: WordTableMap,
  options: WordTableCellRangeOptions
): ReadonlySet<string> | null {
  const { startRow, startColumn, rowSpan, columnSpan } = options;
  const requested = { startRow, startColumn, rowSpan, columnSpan };
  if (![startRow, startColumn, rowSpan, columnSpan].every(Number.isInteger) ||
    rowSpan <= 0 || columnSpan <= 0 || !isRectInsideMap(map, requested)) return null;

  const rect = options.wholeCellsOnly ? options : map.expandRectToMergedCells(requested);
  if (!isRectInsideMap(map, rect) || !rectContainsOnlyCells(map, rect)) return null;
  const owners = new Set(map.cellsInRect(rect).map(cell => cell.id));
  const keys = new Set<string>();
  for (const cell of map.explicitCells) {
    if (cell.semanticCellId !== null && owners.has(cell.semanticCellId)) {
      keys.add(`${cell.rowIndex}:${cell.cellIndex}`);
    }
  }
  return keys.size ? keys : null;
}
