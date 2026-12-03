import { getViewportByCell } from "@univerjs/preset-sheets-core";
import type { WorkbookRange } from "@quirekit/workbook";
import type { GridViewportFrame, WorkbookGridFilterHeaderColumn, WorkbookGridFilterHeaderProjection } from "./types";
import { firstGridAxisEndAfter } from "./coordinates";

/** @param frame - Current native sheet geometry and conversion to host coordinates.
 * @param range - Active filter range published with this worksheet.
 * @param filtered - Condition-bearing columns indexed when the filter changes.
 * @returns Visible header affordances in both fixed and scrolling column panes. */
export function projectGridFilterHeaders({ sheet, scene, canvas, clip }: GridViewportFrame,
  range: WorkbookRange, filtered: ReadonlySet<number>): WorkbookGridFilterHeaderProjection | null {
  const skeleton = sheet.getSkeleton();
  if (!skeleton || range.startRow >= skeleton.getRowCount()) return null;
  const ends = skeleton.columnWidthAccumulation;
  const header = skeleton.rowHeaderWidthAndMarginLeft;
  const worksheet = sheet.getSheet();
  const { startColumn: split } = worksheet.getFreeze();
  const row = range.startRow;
  const first = range.startColumn, end = Math.min(range.endColumn + 1, ends.length);
  if (first >= end) return null;
  const intervals = first < split && split < end ? [[first, split], [split, end]] as const : [[first, end]] as const;
  const visible: WorkbookGridFilterHeaderColumn[] = [];
  const { scaleX } = scene.getAncestorScale();

  // Split frozen and scrolling columns before searching their visible logical interval.
  for (const [start, stop] of intervals) {
    const pane = getViewportByCell(row, start, scene, worksheet);
    if (!pane?.isActive) continue;
    const left = pane.viewportScrollX + pane.left / scaleX;
    const canvasRight = Math.min(canvas.clientWidth, pane.width == null ? canvas.clientWidth - pane.right : pane.left + pane.width);
    const right = pane.viewportScrollX + canvasRight / scaleX;
    const { startY: top, endY: bottom } = skeleton.getNoMergeCellWithCoordByIndex(row, start);
    if (!clip(pane, { left, right, top, bottom })) continue;
    let column = firstGridAxisEndAfter(ends, left - header, start, stop);
    while (column < stop) {
      const { startX, endX } = skeleton.getNoMergeCellWithCoordByIndex(row, column);
      if (endX > right || startX >= right) break;
      if (!(endX > startX)) {
        column = firstGridAxisEndAfter(ends, ends[column]!, column + 1, stop);
        continue;
      }
      // An offscreen trailing edge cannot put its button over the adjacent viewport.
      const edge = clip(pane, { left: Math.max(startX, endX - 0.25), right: endX, top, bottom });
      const cell = edge && clip(pane, { left: startX, right: endX, top, bottom });
      if (cell && cell.right - cell.left >= 8 && cell.bottom - cell.top >= 8) {
        visible.push({ ...cell, cell: { sheetId: range.sheetId, row, column }, filtered: filtered.has(column) });
      }
      column++;
    }
  }
  return visible.length ? { range, columns: visible } : null;
}
