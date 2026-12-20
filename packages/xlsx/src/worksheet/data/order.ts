import type { WorkbookStoredCell } from "@quirekit/workbook";

/** @param left - Earlier position. @param right - Later position.
 * @returns Row-major order without materializing a string key. */
export function compare(left: WorkbookStoredCell, right: WorkbookStoredCell): number {
  return left.row - right.row || left.column - right.column;
}

/** @param cells - Imported or user-supplied positions. @returns Row-major view, borrowing sorted checkpoints. */
export function ordered(cells: readonly WorkbookStoredCell[]): readonly WorkbookStoredCell[] {
  for (let i = 1; i < cells.length; i++) if (compare(cells[i - 1]!, cells[i]!) > 0) return [...cells].sort(compare);
  return cells;
}
