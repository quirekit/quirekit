import { getViewportByCell } from "@univerjs/preset-sheets-core";
import { readWorkbookPivotFieldHeadings, type WorkbookPivotTable } from "@quirekit/workbook";
import type { GridViewportFrame, WorkbookGridPivotFieldHeader } from "../viewport/types";

/** @param frame - Shared native viewport and conversion to grid coordinates. @param tables - Reports on this worksheet.
 * @returns Visible trailing-edge header controls without inspecting any cached source rows. */
export function projectGridPivotFieldHeaders({ sheet, scene, clip }: GridViewportFrame,
  tables: readonly WorkbookPivotTable[]): WorkbookGridPivotFieldHeader[] {
  const skeleton = sheet.getSkeleton();
  if (!skeleton) return [];
  const worksheet = sheet.getSheet();
  const headers: WorkbookGridPivotFieldHeader[] = [];
  for (const table of tables) {
    for (const { row, column, fields, filtered } of readWorkbookPivotFieldHeadings(table)) {
      if (row >= skeleton.getRowCount() || column >= skeleton.getColumnCount()) continue;
      const pane = getViewportByCell(row, column, scene, worksheet);
      if (!pane?.isActive) continue;
      const { startX: left, endX: right, startY: top, endY: bottom } = skeleton.getNoMergeCellWithCoordByIndex(row, column);
      if (!clip(pane, { left: Math.max(left, right - 0.25), right, top, bottom })) continue;
      const visible = clip(pane, { left, right, top, bottom });
      if (visible && visible.right - visible.left >= 8 && visible.bottom - visible.top >= 9) {
        headers.push({ ...visible, pivotId: table.id, cell: { sheetId: table.output.sheetId, row, column }, fields, filtered });
      }
    }
  }
  return headers;
}
