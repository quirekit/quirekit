import { parseWorkbookRange } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";

/** @param range - Rectangle to preserve. @param cut - Overlapping rectangle being replaced.
 * @returns Disjoint untouched strips around the intersection, without enumerating cells. */
export function subtractWorkbookRuleCoverage(range: WorkbookRange, cut: WorkbookRange): WorkbookRange[] {
  const { startRow, endRow, startColumn, endColumn } = range;
  const first = Math.max(startRow, cut.startRow), last = Math.min(endRow, cut.endRow);
  const pieces: WorkbookRange[] = [];
  if (startRow < first) pieces.push({ ...range, endRow: first - 1 });
  if (last < endRow) pieces.push({ ...range, startRow: last + 1 });
  if (startColumn < cut.startColumn) pieces.push({ ...range, startRow: first, endRow: last, endColumn: cut.startColumn - 1 });
  if (cut.endColumn < endColumn) pieces.push({ ...range, startRow: first, endRow: last, startColumn: cut.endColumn + 1 });
  return pieces;
}

/** @param target - Candidate rectangle within a rule.
 * @param origin - First target at which the reference was authored.
 * @param from - Source of a cut on the referenced sheet.
 * @param first - A1 endpoint with its absolute markers. @param second - Optional end of the reference.
 * @returns Targets whose entire resolved reference is inside the cut, retaining identity for full coverage. */
export function workbookMovedRuleCoverage(target: WorkbookRange, origin: WorkbookRange, from: WorkbookRange,
  first: string, second?: string): WorkbookRange | undefined {
  let { startRow, endRow, startColumn, endColumn } = target;
  // Invert each relative offset against the source bounds. A fixed axis either permits every target or none.
  for (const text of second ? [first, second] : [first]) {
    const { startRow: row, startColumn: column } = parseWorkbookRange(from.sheetId, text);
    if (text.includes("$", 1)) {
      if (row < from.startRow || row > from.endRow) return;
    } else {
      startRow = Math.max(startRow, origin.startRow + from.startRow - row);
      endRow = Math.min(endRow, origin.startRow + from.endRow - row);
    }
    if (text.startsWith("$")) {
      if (column < from.startColumn || column > from.endColumn) return;
    } else {
      startColumn = Math.max(startColumn, origin.startColumn + from.startColumn - column);
      endColumn = Math.min(endColumn, origin.startColumn + from.endColumn - column);
    }
    if (startRow > endRow || startColumn > endColumn) return;
  }
  if (startRow === target.startRow && endRow === target.endRow
    && startColumn === target.startColumn && endColumn === target.endColumn) return target;
  return { sheetId: target.sheetId, startRow, endRow, startColumn, endColumn };
}
