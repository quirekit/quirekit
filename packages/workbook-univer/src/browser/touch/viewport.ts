import type { FUniver } from "@univerjs/core/facade";
import { getViewportByCell, SetScrollOperation, sheetContentViewportKeys, Vector2, type IRenderManagerService } from "@univerjs/preset-sheets-core";
import { firstGridAxisEndAfter } from "../presentation/viewport/coordinates";
import { readGridSelection, replayGridSelection } from "../selection";
import type { UniverGridWorkbook } from "../types";

/** @param renders - Projection's canvas manager. @param api - Native view operations.
 * @param workbook - Currently mounted projection. @returns Geometry for one gesture, anchored before any scroll. */
export function touchViewport(renders: IRenderManagerService, api: FUniver, workbook: UniverGridWorkbook) {
  const render = renders.getRenderUnitById(workbook.getId());
  const sheet = workbook.getActiveSheet();
  const skeleton = sheet.getSkeleton();
  if (!render || !skeleton) return;
  const { scene, engine } = render;
  const canvas = engine.getCanvasElement();
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const worksheet = sheet.getSheet();
  const { startRow, startColumn } = worksheet.getFreeze();
  const pane = getViewportByCell(Math.max(0, startRow), Math.max(0, startColumn), scene, worksheet);
  if (!pane) return;
  const { scaleX, scaleY } = scene.getAncestorScale();
  const xScale = canvas.clientWidth / rect.width, yScale = canvas.clientHeight / rect.height;
  const { viewportScrollX, viewportScrollY } = pane;
  const sheetId = sheet.getSheetId();
  const initial = readGridSelection(sheet);

  /** @param x - Client x. @param y - Client y. @returns A logical cell within its own fixed or scrolling pane. */
  function cell(x: number, y: number) {
    const point = scene.getCoordRelativeToViewport(Vector2.FromArray([(x - rect.left) * xScale, (y - rect.top) * yScale]));
    const target = scene.findViewportByPosToScene(point);
    if (!target || !sheetContentViewportKeys.some(key => key === target.viewportKey)) return;
    const { x: left, y: top } = scene.getViewportScrollXY(target);
    const { rowHeightAccumulation: rows, columnWidthAccumulation: cols, rowHeaderWidthAndMarginLeft, columnHeaderHeightAndMarginTop } = skeleton!;
    const column = firstGridAxisEndAfter(cols, point.x / scaleX + left - rowHeaderWidthAndMarginLeft, 0, cols.length);
    const row = firstGridAxisEndAfter(rows, point.y / scaleY + top - columnHeaderHeightAndMarginTop, 0, rows.length);
    if (column < cols.length && row < rows.length) return worksheet.getCellInfoInMergeData(row, column);
  }

  /** @param dx - Horizontal finger displacement. @param dy - Vertical finger displacement. */
  function pan(dx: number, dy: number): void {
    // The main pane excludes the fixed prefix. Let the native scroll operation clamp against the current extents.
    api.syncExecuteCommand(SetScrollOperation.id, {
      unitId: workbook.getId(), sheetId, sheetViewStartRow: 0, sheetViewStartColumn: 0,
      offsetX: Math.max(0, viewportScrollX - dx * xScale / scaleX),
      offsetY: Math.max(0, viewportScrollY - dy * yScale / scaleY)
    });
  }

  /** @param start - Whether the leading handle is moving. @param x - Client x. @param y - Client y. */
  function extend(start: boolean, x: number, y: number): void {
    const hit = cell(x, y);
    if (!hit) return;
    const row = start ? initial.range.endRow : initial.range.startRow;
    const column = start ? initial.range.endColumn : initial.range.startColumn;
    const range = { sheetId, startRow: Math.min(row, hit.startRow), endRow: Math.max(row, hit.endRow),
      startColumn: Math.min(column, hit.startColumn), endColumn: Math.max(column, hit.endColumn) };
    replayGridSelection(api, workbook.getId(), sheet, { range, cell: { sheetId, row, column } });
  }

  /** @param host - Resized grid slot. @returns Whether part of the current cell needed to be brought back on screen. */
  function reveal(host: HTMLElement): boolean {
    // Native visible ranges can still describe the last frame while the keyboard is animating.
    // Use the new host extent and move the unfrozen axes only by the obscured distance.
    const { row, column } = initial.cell;
    const native = skeleton!.getCellWithCoordByIndex(row, column);
    const area = native.isMergedMainCell ? native.mergeInfo : native;
    const left = (area.startX - viewportScrollX) * scaleX, right = (area.endX - viewportScrollX) * scaleX;
    const top = (area.startY - viewportScrollY) * scaleY, bottom = (area.endY - viewportScrollY) * scaleY;
    const dx = column < startColumn ? 0 : Math.max(pane!.left - left, Math.min(0, host.clientWidth - 16 - right));
    const dy = row < startRow ? 0 : Math.max(pane!.top - top, Math.min(0, host.clientHeight - 16 - bottom));
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return false;
    pan(dx / xScale, dy / yScale);
    return true;
  }
  return { canvas, sheetId, initial, cell, pan, extend, reveal };
}
