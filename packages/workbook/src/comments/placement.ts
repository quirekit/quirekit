import { WorkbookError } from "../model/error";
import type { WorkbookAddress, WorkbookRange } from "../model/types";
import { isWorkbookAxisMove, isWorkbookCellShift, isWorkbookRangeOrder, mapWorkbookPosition } from "../structure/positions";
import { workbookRangeContains } from "../model/range";
import type { WorkbookPositionEdit } from "../structure/types";
import { relocateWorkbookCommentRange, workbookCommentCellRange, workbookCommentRange } from "./range";
import { workbookCommentCellKey } from "./store";
import type { WorkbookCommentThread } from "./types";

/** @param range - Visible discussion footprint. @param occupied - Native anchors already used in this worksheet.
 * @returns The first free position in row-major order, or undefined when every position carries a native comment. */
export function freeWorkbookCommentCell(range: WorkbookRange, occupied: ReadonlySet<number>): WorkbookAddress | undefined {
  const { sheetId, startRow, endRow, startColumn, endColumn } = range;
  // The search examines at most one more cell than the number of occupied anchors.
  for (let row = startRow; row <= endRow; row++) {
    for (let column = startColumn; column <= endColumn; column++) {
      const cell = { sheetId, row, column };
      if (!occupied.has(workbookCommentCellKey(cell))) return cell;
    }
  }
}

/** @param range - Discussion footprint. @param occupied - Anchors already preserved or assigned.
 * @returns A free native comment slot in the discussion. */
export function requireWorkbookCommentCell(range: WorkbookRange, occupied: ReadonlySet<number>): WorkbookAddress {
  const cell = freeWorkbookCommentCell(range, occupied);
  if (!cell) throw new WorkbookError("operation-conflict", "选区内没有空闲的原生评论位置。");
  return cell;
}

/** @param threads - Discussions owned by the edited worksheet. @param edit - Accepted coordinate edit.
 * @returns Detached placements including threads removed with their entire footprint. */
export function relocateWorkbookComments(threads: readonly WorkbookCommentThread[], edit: WorkbookPositionEdit): ReadonlyMap<string, WorkbookCommentThread | null> {
  const placed = new Map<string, WorkbookCommentThread | null>();
  const occupied = new Set<number>();
  const displaced: Array<{ thread: WorkbookCommentThread; range: WorkbookRange }> = [];
  // Preserve exact locations of single-cell threads before allocating movable native anchors for regions.
  const ordered = [...threads].sort((a, b) => Number(Boolean(a.range)) - Number(Boolean(b.range)));
  for (const thread of ordered) {
    const range = relocateWorkbookCommentRange(workbookCommentRange(thread), edit);
    if (!range) { placed.set(thread.id, null); continue; }
    const fixedRegion = thread.range && (isWorkbookRangeOrder(edit) || (isWorkbookCellShift(edit) || isWorkbookAxisMove(edit)) && thread.range === range);
    const cell = fixedRegion ? thread.cell : mapWorkbookPosition(thread.cell, edit);
    if (!cell || !workbookRangeContains(range, workbookCommentCellRange(cell))
      || occupied.has(workbookCommentCellKey(cell))) {
      displaced.push({ thread, range });
      continue;
    }
    occupied.add(workbookCommentCellKey(cell));
    placed.set(thread.id, { ...thread, range, cell });
  }
  for (const { thread, range } of displaced) {
    const cell = requireWorkbookCommentCell(range, occupied);
    occupied.add(workbookCommentCellKey(cell));
    placed.set(thread.id, { ...thread, range, cell });
  }
  return placed;
}
