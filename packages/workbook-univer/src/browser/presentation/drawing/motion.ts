import { resizeDrawingFrame, rotateDrawingFrame, type DrawingFrame, type DrawingFramePoint,
  type DrawingFrameRect } from "@quirekit/drawing-geometry";
import { drawingHandleAxes } from "./handles";
import type { GridDrawingDrag, GridDrawingTarget } from "./types";

/** @param value - Proposed movement. @param min - Lowest value. @param max - Highest value. @returns Clamped position. */
function clamp(value: number, min: number, max: number): number { return Math.max(min, Math.min(max, value)); }

/** @param rect - Unrotated worksheet anchor rectangle. @param skeleton - Frozen grid geometry at pickup.
 * @param delta - Requested worksheet-pixel movement. @returns Admitted movement within both sheet edges. */
export function limitGridDrawingTranslation(rect: DrawingFrameRect, skeleton: GridDrawingTarget["skeleton"], delta: DrawingFramePoint): DrawingFramePoint {
  const { x, y, width, height } = rect;
  return { x: clamp(delta.x, -x, Math.max(0, (skeleton.columnWidthAccumulation.at(-1) ?? 0) - x - width)),
    y: clamp(delta.y, -y, Math.max(0, (skeleton.rowHeightAccumulation.at(-1) ?? 0) - y - height)) };
}

/** @param rect - Accepted worksheet frame. @param delta - Admitted movement. @returns Frame with its original dimensions. */
export function translatedGridDrawingRect(rect: DrawingFrameRect, delta: DrawingFramePoint): DrawingFrameRect {
  return { ...rect, x: rect.x + delta.x, y: rect.y + delta.y };
}

/** @param start - Accepted frame. @param end - Locally resized frame.
 * @param right - End of sheet horizontally. @param bottom - End of sheet vertically.
 * @returns Farthest admitted resize along this change, keeping the opposite local handle fixed. */
function limitResize(start: DrawingFrameRect, end: DrawingFrameRect, right: number, bottom: number): DrawingFrameRect {
  // Interpolating the entire frame retains the aspect ratio and the opposite handle even when an anchor hits a sheet edge.
  const edges = [[start.x, end.x], [start.y, end.y],
    [right - start.x - start.width, right - end.x - end.width],
    [bottom - start.y - start.height, bottom - end.y - end.height]] as const;
  let fraction = 1;
  for (const [before, after] of edges) if (after < 0) fraction = Math.min(fraction, before / (before - after));
  if (fraction === 1) return end;
  return { x: Math.max(0, start.x + (end.x - start.x) * fraction),
    y: Math.max(0, start.y + (end.y - start.y) * fraction),
    width: start.width + (end.width - start.width) * fraction,
    height: start.height + (end.height - start.height) * fraction };
}

/** @param state - Captured pointer and committed frame. @param current - Pointer in browser CSS pixels.
 * @returns The unpublished sheet frame once the pointer passes the drag threshold. */
export function moveGridDrawing(state: GridDrawingDrag, current: DrawingFramePoint): DrawingFrame | null {
  const dx = current.x - state.start.x, dy = current.y - state.start.y;
  if (Math.hypot(dx, dy) < 4) return null;
  const { frame, point, handle } = state;
  const { x: left, y: top, width, height } = frame.rect;
  const right = left + width, bottom = top + height;
  const horizontal = dx / state.scale[0], vertical = dy / state.scale[1];
  const sheetPoint = { x: point.x + horizontal, y: point.y + vertical };
  if (handle === "rotate") return rotateDrawingFrame(frame, point, sheetPoint);
  if (typeof handle === "number" || handle === "connector-start" || handle === "connector-end") return null;
  const far = Math.max(right, state.skeleton.columnWidthAccumulation.at(-1) ?? 0);
  const end = Math.max(bottom, state.skeleton.rowHeightAccumulation.at(-1) ?? 0);
  if (!handle) return { ...frame, rect: translatedGridDrawingRect(frame.rect,
    limitGridDrawingTranslation(frame.rect, state.skeleton, { x: horizontal, y: vertical })) };
  const native = state.command !== "updateChart";
  const minWidth = Math.min(native ? 12 : 90, width), minHeight = Math.min(native ? 12 : 64, height);
  if (frame.rotation) {
    const next = resizeDrawingFrame(frame, point, sheetPoint, handle, state.picture, { width: minWidth, height: minHeight });
    return { ...next, rect: limitResize(frame.rect, next.rect, far, end) };
  }

  // Upright frames preserve their established resize behavior, including the dominant input axis for pictures.
  const [across, down] = drawingHandleAxes(handle);
  if (state.picture && across && down) {
    if (width <= 0 || height <= 0) return null;
    const xGrowth = across * horizontal / width, yGrowth = down * vertical / height;
    const largest = Math.min((across < 0 ? right : far - left) / width, (down < 0 ? bottom : end - top) / height);
    const scale = clamp(1 + (Math.abs(xGrowth) >= Math.abs(yGrowth) ? xGrowth : yGrowth),
      Math.min(1, Math.max(12 / width, 12 / height)), largest);
    return { ...frame, rect: { x: across < 0 ? right - width * scale : left, y: down < 0 ? bottom - height * scale : top,
      width: width * scale, height: height * scale } };
  }
  const x = across === -1 ? clamp(left + horizontal, 0, right - minWidth) : left;
  const y = down === -1 ? clamp(top + vertical, 0, bottom - minHeight) : top;
  const trailingX = across === 1 ? clamp(right + horizontal, left + minWidth, far) : right;
  const trailingY = down === 1 ? clamp(bottom + vertical, top + minHeight, end) : bottom;
  return { ...frame, rect: { x, y, width: trailingX - x, height: trailingY - y } };
}
