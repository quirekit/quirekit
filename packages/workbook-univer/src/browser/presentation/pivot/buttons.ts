import { getViewportByCell } from "@univerjs/preset-sheets-core";
import type { WorkbookPivotExpansionPoint, WorkbookPivotTable } from "@quirekit/workbook";
import { gridPivotButtonSpace, gridPivotLabels } from "./labels";
import { firstGridAxisEndAfter, gridPaneIntervals } from "../viewport/coordinates";
import type { GridViewportFrame, WorkbookGridPivotButton } from "../viewport/types";

/** @param ends - Native cumulative row heights or column widths. @param start - First index in the pane.
 * @param stop - Exclusive end index. @param leading - Leading viewport coordinate of the same axis.
 * @param trailing - Trailing viewport coordinate. @returns Only indices with nonzero visible extent. */
function* visibleIndices(ends: readonly number[], start: number, stop: number, leading: number, trailing: number) {
  let index = firstGridAxisEndAfter(ends, leading, start, stop);
  while (index < stop && (ends[index - 1] ?? 0) < trailing) {
    yield index;
    index = firstGridAxisEndAfter(ends, ends[index]!, index + 1, stop);
  }
}

/** @param frame - Shared native viewport in CSS pixels. @param tables - Current worksheet's reports with buttons enabled.
 * @returns Visible button rectangles aligned with the pane that owns each label. */
export function projectGridPivotButtons({ sheet, scene, canvas, clip }: GridViewportFrame,
  tables: readonly WorkbookPivotTable[]): WorkbookGridPivotButton[] {
  const skeleton = sheet.getSkeleton();
  if (!skeleton) return [];
  const worksheet = sheet.getSheet();
  const { startRow: frozenRows, startColumn: frozenColumns } = worksheet.getFreeze();
  const { scaleX, scaleY } = scene.getAncestorScale();
  const rowHeader = skeleton.columnHeaderHeightAndMarginTop, columnHeader = skeleton.rowHeaderWidthAndMarginLeft;
  const buttons: WorkbookGridPivotButton[] = [];
  for (const table of tables) {
    const { startRow, endRow, startColumn, endColumn } = table.output;
    const lastRow = Math.min(endRow, skeleton.getRowCount() - 1);
    const lastColumn = Math.min(endColumn, skeleton.getColumnCount() - 1);
    if (lastRow < startRow || lastColumn < startColumn) continue;
    for (const [first, last] of gridPaneIntervals(startRow, lastRow, frozenRows)) {
      for (const [left, right] of gridPaneIntervals(startColumn, lastColumn, frozenColumns)) {
        const pane = getViewportByCell(first, left, scene, worksheet);
        if (!pane?.isActive) continue;
        const start = skeleton.getNoMergeCellWithCoordByIndex(first, left);
        const end = skeleton.getNoMergeCellWithCoordByIndex(last, right);
        if (!clip(pane, { left: start.startX, right: end.endX, top: start.startY, bottom: end.endY })) continue;
        const { rows, columns } = gridPivotLabels(table);
        const paneRight = pane.width == null ? canvas.clientWidth - pane.right : pane.left + pane.width;
        const paneBottom = pane.height == null ? canvas.clientHeight - pane.bottom : pane.top + pane.height;

        // The pane bounds are CSS pixels, while the cumulative sizes and scroll offsets are unscaled sheet pixels.
        // Only the two visible axis runs need to be visited. A run of hidden indices is skipped by the size search.
        const visibleRows = visibleIndices(skeleton.rowHeightAccumulation, first, last + 1,
          pane.viewportScrollY + pane.top / scaleY - rowHeader, pane.viewportScrollY + paneBottom / scaleY - rowHeader);
        const visibleColumns = visibleIndices(skeleton.columnWidthAccumulation, left, right + 1,
          pane.viewportScrollX + pane.left / scaleX - columnHeader, pane.viewportScrollX + paneRight / scaleX - columnHeader);

        /** @param point - A label in the visible row or column run. */
        function append(point: WorkbookPivotExpansionPoint): void {
          if (point.row < first || point.row > last || point.column < left || point.column > right) return;
          const { startX, endX, startY, endY } = skeleton!.getNoMergeCellWithCoordByIndex(point.row, point.column);
          const bounds = { left: Math.max(startX, endX - gridPivotButtonSpace), right: endX, top: startY, bottom: endY };
          if (!clip(pane, { ...bounds, left: Math.max(bounds.left, endX - 0.25) })) return;
          const area = clip(pane, bounds);
          if (area && area.right - area.left >= 8 && area.bottom - area.top >= 9) buttons.push({ ...area, cell: point, pivotId: table.id });
        }
        if (rows.size) for (const row of visibleRows) rows.get(row)?.forEach(append);
        if (columns.size) for (const column of visibleColumns) columns.get(column)?.forEach(append);
      }
    }
  }
  return buttons;
}
