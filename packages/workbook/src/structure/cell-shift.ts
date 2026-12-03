import { WorkbookError } from "../model/error";
import { validateWorkbookRange, workbookRangesOverlap } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";
import { mapWorkbookAddress, mapWorkbookAxisSpan, mapWorkbookRange, workbookAxisLength } from "./map";
import type { WorkbookAxisSplice, WorkbookCellShift } from "./types";

const directions = { down: "insert", right: "insert", up: "delete", left: "delete" } as const;

/** @param shift - Serialized regional edit or proposed change. */
export function validateWorkbookCellShift(shift: WorkbookCellShift): void {
  validateWorkbookRange(shift);
  if (!shift.sheetId || typeof shift.sheetId !== "string" || !Object.hasOwn(directions, shift.direction)) {
    throw new WorkbookError("invalid-input", "Choose a direction and worksheet for the cell shift.");
  }
  if (shift.totalsTableId !== undefined && (typeof shift.totalsTableId !== "string" || !/^[A-Z0-9_.:-]{1,128}$/iu.test(shift.totalsTableId)
    || shift.direction !== "up" && shift.direction !== "down" || shift.startRow !== shift.endRow)) {
    throw new WorkbookError("invalid-input", "汇总行移动须对应一张原生表及一行单元格。");
  }
}

/** @param shift - Validated cell shift. @returns Its movement along the affected lanes. */
export function workbookCellShiftSplice(shift: WorkbookCellShift): WorkbookAxisSplice {
  const vertical = shift.direction === "down" || shift.direction === "up";
  const index = vertical ? shift.startRow : shift.startColumn;
  const end = vertical ? shift.endRow : shift.endColumn;
  return { sheetId: shift.sheetId, axis: vertical ? "row" : "column", index, count: end - index + 1, kind: directions[shift.direction] };
}

/** @param shift - Validated operation. @returns Physical worksheet strip affected by the command. */
export function workbookCellShiftWriteRange(shift: WorkbookCellShift): WorkbookRange {
  const { sheetId, startRow, endRow, startColumn, endColumn } = shift;
  const { axis } = workbookCellShiftSplice(shift);
  return { sheetId, startRow, endRow: axis === "row" ? workbookAxisLength(axis) - 1 : endRow,
    startColumn, endColumn: axis === "column" ? workbookAxisLength(axis) - 1 : endColumn };
}

/** @param cell - Original coordinate. @param shift - Regional edit. @param splice - Optional precomputed lane movement.
 * @returns Surviving coordinate or null when removed from its lane. */
export function mapWorkbookShiftAddress(cell: WorkbookAddress, shift: WorkbookCellShift, splice = workbookCellShiftSplice(shift)): WorkbookAddress | null {
  const outside = splice.axis === "row" ? cell.column < shift.startColumn || cell.column > shift.endColumn
    : cell.row < shift.startRow || cell.row > shift.endRow;
  return outside ? cell : mapWorkbookAddress(cell, splice);
}

/** @param range - A single-cell or rectangular reference. @param shift - Regional edit.
 * @returns Mapped reference, or null when entirely deleted. References spanning other lanes keep their coordinates. */
export function mapWorkbookShiftReference(range: WorkbookRange, shift: WorkbookCellShift): WorkbookRange | null {
  const splice = workbookCellShiftSplice(shift);
  if (!withinShiftLanes(range, shift, splice.axis) || !workbookRangesOverlap(range, workbookCellShiftWriteRange(shift))) return range;
  const next = mapWorkbookRange(range, splice);
  return next && next.startRow === range.startRow && next.endRow === range.endRow
    && next.startColumn === range.startColumn && next.endColumn === range.endColumn ? range : next;
}

/** @param range - Coverage that follows actual cells. @param shift - Regional edit.
 * @returns Non-overlapping surviving rectangles, leaving newly inserted cells outside the original coverage. */
export function mapWorkbookShiftCoverage(range: WorkbookRange, shift: WorkbookCellShift): WorkbookRange[] {
  if (!workbookRangesOverlap(range, workbookCellShiftWriteRange(shift))) return [range];
  const splice = workbookCellShiftSplice(shift);
  const row = splice.axis === "row";
  const first = row ? "startRow" : "startColumn", last = row ? "endRow" : "endColumn";
  const near = row ? "startColumn" : "startRow", far = row ? "endColumn" : "endRow";
  const result: WorkbookRange[] = [];
  // Split the unaffected lanes from the middle strip before mapping the moved axis.
  if (range[near] < shift[near]) result.push({ ...range, [far]: shift[near] - 1 });
  if (range[far] > shift[far]) result.push({ ...range, [near]: shift[far] + 1 });
  const center = { ...range, [near]: Math.max(range[near], shift[near]), [far]: Math.min(range[far], shift[far]) };
  for (const span of mapWorkbookAxisSpan({ first: range[first], last: range[last] }, splice)) {
    result.push({ ...center, [first]: span.first, [last]: span.last });
  }
  return result;
}

/** @param range - Source geometry. @param shift - Proposed operation. @returns Whether insertion would move it off the grid. */
export function workbookCellShiftOverflows(range: WorkbookRange, shift: WorkbookCellShift): boolean {
  const splice = workbookCellShiftSplice(shift);
  if (splice.kind === "delete" || !withinShiftLanes(range, shift, splice.axis)) return false;
  const tail = workbookCellShiftWriteRange(shift);
  const edge = workbookAxisLength(splice.axis) - splice.count;
  return workbookRangesOverlap(range, splice.axis === "row"
    ? { ...tail, startRow: Math.max(edge, tail.startRow) }
    : { ...tail, startColumn: Math.max(edge, tail.startColumn) });
}

/** @param range - Source reference. @param shift - Selected lanes. @param axis - Movement axis.
 * @returns Whether the reference is wholly inside the lanes in the perpendicular direction. */
function withinShiftLanes(range: WorkbookRange, shift: WorkbookCellShift, axis: WorkbookAxisSplice["axis"]): boolean {
  return axis === "row" ? range.startColumn >= shift.startColumn && range.endColumn <= shift.endColumn
    : range.startRow >= shift.startRow && range.endRow <= shift.endRow;
}
