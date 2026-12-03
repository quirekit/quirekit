import type { Univer } from "@univerjs/core";
import { INTERCEPTOR_POINT, SheetInterceptorService } from "@univerjs/sheets";
import type { WorkbookCommentChange, WorkbookCommentThread, WorkbookSession } from "@quirekit/workbook";
import type { UniverGridWorkbook } from "../types";
import { refreshGridCellAppearance } from "./refresh";

const openMark = { color: "#a52e6a", size: 7 };
const resolvedMark = { color: "#697386", size: 7 };

/** @param univer - Current rendering runtime. @param grid - Mounted worksheet projection.
 * @param session - Canonical comment index. @returns Paint binding with commit-scoped invalidation. */
export function bindGridCommentMarkers(univer: Univer, grid: UniverGridWorkbook, session: WorkbookSession) {
  const id = grid.getId();
  let hasComments = session.commentThreads().length > 0;
  const binding = univer.__getInjector().get(SheetInterceptorService).intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
    displayOnly: true, priority: 10,
    handler(cell, { unitId, subUnitId, row, col }, next) {
      const data = next(cell);
      // Univer paints the marker in the same pane and zoom space as the cell.
      const thread = hasComments && unitId === id && session.cellCommentAt({ sheetId: subUnitId, row, column: col });
      return thread ? { ...data, markers: { ...data?.markers, tr: thread.resolved ? resolvedMark : openMark } } : data;
    }
  });
  return {
    /** @param changes - Canonical publication. Text-only changes do not invalidate the canvas. */
    update(changes: readonly WorkbookCommentChange[]): void {
      hasComments = session.commentThreads().length > 0;
      const touched = new Set<string>();
      for (const { before, after } of changes) {
        if (sameMarker(before, after)) continue;
        if (before) touched.add(before.cell.sheetId);
        if (after) touched.add(after.cell.sheetId);
      }
      if (touched.size) refreshGridCellAppearance(univer, grid, [...touched]);
    },
    /** Removes the grid's renderer interceptor. */
    dispose(): void { binding.dispose(); }
  };
}

/** @param before - Previous comment. @param after - Next comment. @returns Whether the same marker stays in place. */
function sameMarker(before: WorkbookCommentThread | null, after: WorkbookCommentThread | null): boolean {
  return before !== null && after !== null && before.resolved === after.resolved && before.cell.sheetId === after.cell.sheetId
    && before.cell.row === after.cell.row && before.cell.column === after.cell.column;
}
