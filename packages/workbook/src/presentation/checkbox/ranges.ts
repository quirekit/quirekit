import { WorkbookError } from "../../model/error";
import { indexWorkbookRanges } from "../../model/range-index";
import { validateWorkbookRange, workbookRangesOverlap, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";

/** Shared bounds for independently stored checkbox areas. */
const empty: readonly WorkbookRange[] = Object.freeze([]);

/** @param range - Area with a checkbox. @param target - Area to change.
 * @returns Disjoint pieces outside the target, without allocating individual cells. */
function subtract(range: WorkbookRange, target: WorkbookRange): WorkbookRange[] {
  if (!workbookRangesOverlap(range, target)) return [range];
  const startRow = Math.max(range.startRow, target.startRow);
  const endRow = Math.min(range.endRow, target.endRow);
  const pieces: WorkbookRange[] = [];
  if (range.startRow < startRow) pieces.push({ ...range, endRow: startRow - 1 });
  if (range.endRow > endRow) pieces.push({ ...range, startRow: endRow + 1 });
  if (range.startColumn < target.startColumn) pieces.push({ ...range, startRow, endRow, endColumn: target.startColumn - 1 });
  if (range.endColumn > target.endColumn) pieces.push({ ...range, startRow, endRow, startColumn: target.endColumn + 1 });
  return pieces;
}

/** @param ranges - Existing disjoint areas. @param target - New area. @param enabled - Whether its cells get checkboxes.
 * @returns The updated disjoint areas. */
export function patchWorkbookCheckboxes(ranges: readonly WorkbookRange[], target: WorkbookRange, enabled: boolean): readonly WorkbookRange[] {
  if (enabled && ranges.some(range => range.startRow <= target.startRow && range.endRow >= target.endRow
    && range.startColumn <= target.startColumn && range.endColumn >= target.endColumn)) return ranges;
  const next = ranges.flatMap(range => subtract(range, target));
  if (enabled) next.push(target);
  return next;
}

/** @param left - Previous coverage. @param right - Current coverage. @returns Whether the canonical areas agree. */
export function sameWorkbookCheckboxes(left?: readonly WorkbookRange[], right?: readonly WorkbookRange[]): boolean {
  return left === right || JSON.stringify(left ?? empty) === JSON.stringify(right ?? empty);
}

/** @param ranges - Canonical coverage in row-major order. @returns Spatial lookup pruned to the requested area. */
export function indexWorkbookCheckboxes(ranges: readonly WorkbookRange[]) {
  return indexWorkbookRanges(ranges, range => range);
}

/** @param sheetId - Owner of the range metadata. @param source - Incoming authored or imported areas.
 * @returns Detached checked geometry and its point and range index. */
export function copyWorkbookCheckboxes(sheetId: string, source: readonly WorkbookRange[] = empty) {
  if (source.length > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "The worksheet has too many distinct checkbox areas.");
  const ranges = source.length ? Object.freeze(source.map(range => {
    validateWorkbookRange(range);
    if (range.sheetId !== sheetId) throw new WorkbookError("invalid-input", "Checkboxes must belong to their worksheet.");
    const { startRow, endRow, startColumn, endColumn } = range;
    return Object.freeze({ sheetId, startRow, endRow, startColumn, endColumn });
  }).sort((a, b) => a.startRow - b.startRow || a.startColumn - b.startColumn)) : empty;
  const scan = indexWorkbookCheckboxes(ranges);
  if (ranges.some(range => scan(range, other => range !== other))) {
    throw new WorkbookError("invalid-input", "Checkbox areas cannot overlap.");
  }
  return { ranges, scan };
}
