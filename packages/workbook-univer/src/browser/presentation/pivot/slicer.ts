import { getViewportByCell } from "@univerjs/preset-sheets-core";
import type { GridViewportFrame, WorkbookGridPivotSlicer, WorkbookGridPivotSlicerSource } from "../viewport/types";

/** @param frame - Current sheet and frozen or scrolling pane geometry. @param entries - Retained slicers on this worksheet.
 * @returns Visible DOM control bounds and their unclipped frame so scrolling cannot reflow the control. */
export function projectGridPivotSlicers({ sheet, scene, clip }: GridViewportFrame,
  entries: readonly WorkbookGridPivotSlicerSource[]): WorkbookGridPivotSlicer[] {
  const skeleton = sheet.getSkeleton();
  if (!skeleton) return [];
  const worksheet = sheet.getSheet();
  const rows = skeleton.getRowCount(), columns = skeleton.getColumnCount();
  return entries.flatMap(entry => {
    const { from, to } = entry.view.anchor;
    if (from.row >= rows || from.column >= columns || to.row >= rows || to.column >= columns) return [];
    const first = skeleton.getNoMergeCellWithCoordByIndex(from.row, from.column);
    const last = skeleton.getNoMergeCellWithCoordByIndex(to.row, to.column);
    const pane = getViewportByCell(from.row, from.column, scene, worksheet);
    const bounds = { left: first.startX + from.x, top: first.startY + from.y, right: last.startX + to.x, bottom: last.startY + to.y };
    const visible = clip(pane, bounds);
    const frame = visible && clip(pane, bounds, false);
    return frame ? [{ ...entry, frame, visible }] : [];
  });
}
