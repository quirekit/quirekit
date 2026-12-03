import { getViewportByCell } from "@univerjs/preset-sheets-core";
import { readGridSelection } from "../../selection";
import type { WorkbookGridRectangle } from "../../types";
import { firstGridAxisEndAfter, gridPaneIntervals } from "./coordinates";
import type { GridViewportFrame, WorkbookGridReadingEffects, WorkbookGridReadingProjection } from "./types";

/** @param frame - Current sheet geometry and host coordinate transform.
 * @param effects - Local display options. @param cellFocused - Cell selection owns focus instead of a drawing.
 * @returns Non-overlapping rectangle fragments for each requested effect. */
export function projectReadingView(frame: GridViewportFrame, effects: WorkbookGridReadingEffects,
  cellFocused: boolean): WorkbookGridReadingProjection | null {
  const { sheet, scene, clip } = frame;
  const skeleton = sheet.getSkeleton();
  if (!skeleton || !skeleton.getRowCount() || !skeleton.getColumnCount()) return null;
  const worksheet = sheet.getSheet();
  const { startRow, startColumn } = worksheet.getFreeze();
  const rows = gridPaneIntervals(0, skeleton.getRowCount() - 1, startRow);
  const columns = gridPaneIntervals(0, skeleton.getColumnCount() - 1, startColumn);
  const selection = effects.highlight && cellFocused ? readGridSelection(sheet) : undefined;
  const focus = selection && skeleton.getCellWithCoordByIndex(selection.cell.row, selection.cell.column);
  const active = focus?.isMerged ? focus.mergeInfo : focus;
  const comfort: WorkbookGridRectangle[] = [];
  const bands: WorkbookGridRectangle[] = [];
  const highlight: WorkbookGridRectangle[] = [];

  // Project each pane using its own camera. Worksheet-space clamping keeps frozen cells out of the scrolling projection.
  for (const [firstRow, lastRow] of rows) {
    for (const [firstColumn, lastColumn] of columns) {
      const pane = getViewportByCell(firstRow, firstColumn, scene, worksheet);
      if (!pane?.isActive) continue;
      const start = skeleton.getNoMergeCellWithCoordByIndex(firstRow, firstColumn);
      const end = skeleton.getNoMergeCellWithCoordByIndex(lastRow, lastColumn);
      const area = { left: start.startX, right: end.endX, top: start.startY, bottom: end.endY };
      const body = clip(pane, area);
      if (!body) continue;
      if (effects.comfort) comfort.push(body);
      if (active) {
        const horizontal = selection?.axis !== "column" ? clip(pane, {
          ...area, top: Math.max(area.top, active.startY), bottom: Math.min(area.bottom, active.endY)
        }) : null;
        const vertical = selection?.axis !== "row" ? clip(pane, {
          ...area, left: Math.max(area.left, active.startX), right: Math.min(area.right, active.endX)
        }) : null;
        appendHighlight(highlight, horizontal, vertical);
      }
      if (effects.bands) {
        const header = skeleton.columnHeaderHeightAndMarginTop;
        const visibleStart = pane.viewportScrollY + pane.top / scene.getAncestorScale().scaleY - header;
        appendBands(bands, skeleton.rowHeightAccumulation, header, firstRow, lastRow + 1, visibleStart,
          (top, bottom) => clip(pane, { ...area, top, bottom }));
      }
    }
  }
  return { comfort, bands, highlight };
}

/** @param items - Visible highlight fragments. @param horizontal - Clipped row band.
 * @param vertical - Clipped column band, spanning the pane height. */
function appendHighlight(items: WorkbookGridRectangle[], horizontal: WorkbookGridRectangle | null,
  vertical: WorkbookGridRectangle | null): void {
  if (vertical) items.push(vertical);
  if (!horizontal) return;
  if (!vertical) { items.push(horizontal); return; }
  // Paint the row on either side of the column so opacity is uniform at the intersection.
  if (horizontal.left < vertical.left) items.push({ ...horizontal, right: vertical.left });
  if (horizontal.right > vertical.right) items.push({ ...horizontal, left: vertical.right });
}

/** @param items - Visible striped row fragments. @param ends - Unscaled row ends without the column heading.
 * @param header - Column heading extent. @param first - First logical row in the pane.
 * @param stop - Exclusive logical row bound. @param visibleStart - Pane camera's leading row-space coordinate.
 * @param project - Clips a row in worksheet coordinates, including the heading. */
function appendBands(items: WorkbookGridRectangle[], ends: readonly number[], header: number, first: number,
  stop: number, visibleStart: number, project: (top: number, bottom: number) => WorkbookGridRectangle | null): void {
  // Enter the visible range directly and skip equal cumulative ends in hidden row runs.
  let row = firstGridAxisEndAfter(ends, visibleStart, first, stop);
  while (row < stop) {
    const end = ends[row]!;
    const fragment = project(header + (ends[row - 1] ?? 0), header + end);
    if (!fragment) break;
    if (row % 2 === 1) items.push(fragment);
    row++;
    if (row < stop && ends[row] === end) row = firstGridAxisEndAfter(ends, end, row + 1, stop);
  }
}
