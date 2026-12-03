import { workbookRangeSize } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";
import { mapWorkbookShiftReference } from "../structure/cell-shift";
import { mapWorkbookRange } from "../structure/map";
import { mapWorkbookMovedReference } from "../structure/move";
import { isWorkbookAxisMove, isWorkbookCellShift, isWorkbookRangeOrder, mapWorkbookPosition } from "../structure/positions";
import type { WorkbookPositionEdit } from "../structure/types";
import type { WorkbookCommentThread } from "./types";

/** @param cell - Worksheet cell. @returns A rectangle containing only that cell. */
export function workbookCommentCellRange({ sheetId, row, column }: WorkbookAddress): WorkbookRange {
  return { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
}

/** @param thread - Confirmed comment or a legacy single-cell note. @returns All cells covered by the discussion. */
export function workbookCommentRange(thread: WorkbookCommentThread): WorkbookRange {
  return thread.range ?? workbookCommentCellRange(thread.cell);
}

/** @param a - First comment scope. @param b - Second comment scope. @returns Whether their coverage agrees. */
export function sameWorkbookCommentRange(a: WorkbookRange, b: WorkbookRange): boolean {
  return a.sheetId === b.sheetId && a.startRow === b.startRow && a.endRow === b.endRow
    && a.startColumn === b.startColumn && a.endColumn === b.endColumn;
}

/** @param range - Discussion scope before the edit. @param edit - Committed structural change.
 * @returns Surviving region. A single-cell discussion follows its sorted record. */
export function relocateWorkbookCommentRange(range: WorkbookRange, edit: WorkbookPositionEdit): WorkbookRange | null {
  if (isWorkbookCellShift(edit)) return mapWorkbookShiftReference(range, edit);
  if (isWorkbookAxisMove(edit)) return mapWorkbookMovedReference(range, edit);
  if (!isWorkbookRangeOrder(edit)) return mapWorkbookRange(range, edit);
  if (range.sheetId !== edit.sheetId || workbookRangeSize(range) !== 1) return range;
  const cell = mapWorkbookPosition({ sheetId: range.sheetId, row: range.startRow, column: range.startColumn }, edit);
  return cell && workbookCommentCellRange(cell);
}
