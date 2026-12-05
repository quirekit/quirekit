import type { getViewportByCell } from "@univerjs/preset-sheets-core";
import type { WorkbookGridRectangle } from "../../types";

/** @param ends - Cumulative unscaled cell sizes. @param position - Worksheet-space boundary.
 * @param first - Inclusive lower index. @param stop - Exclusive upper index.
 * @returns First position ending strictly after the boundary, skipping equal ends in a hidden run. */
export function firstGridAxisEndAfter(ends: readonly number[], position: number, first: number, stop: number): number {
  while (first < stop) {
    const middle = Math.floor((first + stop) / 2);
    if (ends[middle]! <= position) first = middle + 1;
    else stop = middle;
  }
  return first;
}

/** @param first - First included coordinate. @param last - Last included coordinate.
 * @param split - First scrolling coordinate, or -1 when the axis has no fixed interval.
 * @returns At most two inclusive intervals in the same pane. */
export function gridPaneIntervals(first: number, last: number, split: number): readonly (readonly [number, number])[] {
  return first < split && split <= last ? [[first, split - 1], [split, last]] : [[first, last]];
}

/** @param parent - Grid host. @param canvas - Native drawing surface. @param scene - Current render scene.
 * @param main - Scrollbar owner shared by the four possible sheet panes.
 * @returns Projection from sheet coordinates to host CSS coordinates, captured once per observation. */
export function readGridViewportProjection(parent: HTMLElement, canvas: HTMLCanvasElement, scene: Parameters<typeof getViewportByCell>[2],
  main?: ReturnType<typeof getViewportByCell>) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height || !parent.clientWidth || !parent.clientHeight) return;
  const frame = parent.getBoundingClientRect(), surface = canvas.getBoundingClientRect();
  const hostScaleX = frame.width / parent.clientWidth, hostScaleY = frame.height / parent.clientHeight;
  if (!hostScaleX || !hostScaleY) return;
  const { scaleX, scaleY } = scene.getAncestorScale();
  const scroll = main?.getScrollBar();
  const rightEdge = width - (scroll?.verticalScrollTrack?.visible ? scroll.totalSize : 0);
  const bottomEdge = height - (scroll?.horizonScrollTrack?.visible ? scroll.totalSize : 0);
  const originX = (surface.left - frame.left) / hostScaleX, originY = (surface.top - frame.top) / hostScaleY;
  const factorX = surface.width / width / hostScaleX, factorY = surface.height / height / hostScaleY;

  /** @param pane - Native frozen or scrolling pane. @param area - Sheet-space bounds including the worksheet headings.
   * @param clipped - Constrain bounds to the pane. @returns Positive-area rectangle relative to the host. */
  return (pane: ReturnType<typeof getViewportByCell>, area: WorkbookGridRectangle, clipped = true): WorkbookGridRectangle | null => {
    if (!pane?.isActive) return null;
    // Pane origins and effective extents are in scaled canvas pixels. Scroll offsets remain in sheet space.
    const startX = (area.left - pane.viewportScrollX) * scaleX, endX = (area.right - pane.viewportScrollX) * scaleX;
    const startY = (area.top - pane.viewportScrollY) * scaleY, endY = (area.bottom - pane.viewportScrollY) * scaleY;
    const left = clipped ? Math.max(pane.left, startX) : startX;
    const right = clipped ? Math.min(pane.width == null ? width - pane.right : pane.left + pane.width, rightEdge, endX) : endX;
    const top = clipped ? Math.max(pane.top, startY) : startY;
    const bottom = clipped ? Math.min(pane.height == null ? height - pane.bottom : pane.top + pane.height, bottomEdge, endY) : endY;
    if (!(right > left && bottom > top)) return null;
    return { left: originX + left * factorX, right: originX + right * factorX, top: originY + top * factorY, bottom: originY + bottom * factorY };
  };
}
