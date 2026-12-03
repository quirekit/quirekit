import type { WorkbookAddress, WorkbookDimensionAxis } from "@quirekit/workbook";
import { SHEET_VIEWPORT_KEY, type Scene } from "@univerjs/preset-sheets-core";
import type { UniverGridWorksheet, WorkbookGridCellAnchor } from "../../types";
import { readGridViewportProjection } from "./coordinates";

const rowPanes = [SHEET_VIEWPORT_KEY.VIEW_ROW_TOP, SHEET_VIEWPORT_KEY.VIEW_ROW_BOTTOM] as const;
const columnPanes = [SHEET_VIEWPORT_KEY.VIEW_COLUMN_LEFT, SHEET_VIEWPORT_KEY.VIEW_COLUMN_RIGHT] as const;

/** @param parent - Mount point of the clipping surface. @param sheet - Current worksheet geometry.
 * @param scene - Native panes with zoom and scroll. @param canvas - Render surface in CSS pixels. @param cell - Primary cell of the active column.
 * @returns Visible letter heading with room for a command and the native resize handle. */
export function readGridColumnHeading(parent: HTMLElement, sheet: UniverGridWorksheet, scene: Scene, canvas: HTMLCanvasElement,
  cell: WorkbookAddress): WorkbookGridCellAnchor | null {
  const skeleton = sheet.getSkeleton();
  if (!skeleton) return null;
  const { column } = cell;
  const { columnWidthAccumulation: ends, rowHeaderWidthAndMarginLeft: origin, columnHeaderHeightAndMarginTop: bottom } = skeleton;
  const start = ends[column - 1] ?? 0, end = ends[column];
  if (end === undefined || end <= start || !bottom) return null;
  const { xSplit } = sheet.getSheet().getFreeze();
  const pane = scene.getViewport(columnPanes[column < xSplit ? 0 : 1]);
  const clip = readGridViewportProjection(parent, canvas, scene, scene.getViewport(SHEET_VIEWPORT_KEY.VIEW_MAIN));
  if (!clip) return null;
  const left = origin + start, right = origin + end;
  // A scrolled-off trailing edge cannot own the control or take clicks from another pane's resize border.
  if (!clip(pane, { left: Math.max(left, right - .25), right, top: 0, bottom })) return null;
  const rect = clip(pane, { left, right, top: 0, bottom });
  if (!rect || rect.right - rect.left < 2 * Math.min(22, rect.bottom - rect.top - 2) + 10) return null;
  return { ...rect, cell };
}

/** @param scene - Native render scene with current pane state. @param canvas - Canvas sized in CSS pixels.
 * @param axis - Direction to project on. @param frozen - Fixed prefix length. @param count - Number of axis positions.
 * @returns The clipped fixed and scrollable heading panes in canvas order. */
export function readGridHeadingPanes(scene: Scene, canvas: HTMLCanvasElement, axis: WorkbookDimensionAxis, frozen: number, count: number) {
  const byRow = axis === "row";
  const scrollbar = scene.getViewport(SHEET_VIEWPORT_KEY.VIEW_MAIN)?.getScrollBar();
  const track = byRow ? scrollbar?.horizonScrollTrack : scrollbar?.verticalScrollTrack;
  const extent = (byRow ? canvas.clientHeight : canvas.clientWidth) - (track?.visible ? scrollbar!.totalSize : 0);
  const keys = byRow ? rowPanes : columnPanes;
  return keys.flatMap((key, index) => {
    const pane = scene.getViewport(key);
    const first = index === 0 ? 0 : frozen, end = index === 0 ? frozen : count;
    if (!pane?.isActive || first >= end) return [];
    const start = byRow ? pane.top : pane.left;
    const length = byRow ? pane.height : pane.width;
    const trailing = Math.min(extent, length == null ? extent - (byRow ? pane.bottom : pane.right) : start + length);
    return trailing <= start ? [] : [{ first, end, start, trailing, scroll: byRow ? pane.viewportScrollY : pane.viewportScrollX }];
  });
}
