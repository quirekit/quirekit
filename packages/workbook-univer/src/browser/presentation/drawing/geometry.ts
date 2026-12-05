import { drawingFrameRotation, projectDrawingInkBounds, rotatedDrawingBounds, transformDrawingPoint,
  type DrawingFrame, type DrawingFramePoint, type DrawingFrameRect } from "@quirekit/drawing-geometry";
import type { SpreadsheetSkeleton } from "@univerjs/preset-sheets-core";
import { formatWorkbookColumn, workbookFixedPictureAnchor, type WorkbookDrawingAnchor, type WorkbookDrawingPicture, type WorkbookDrawingPoint, type WorkbookFloatingShape } from "@quirekit/workbook";
import type { WorkbookGridDrawing, WorkbookGridObject } from "../../types";

/** @param drawing - Projected worksheet resource. @returns Its clockwise angle, with chart frames upright. */
export function gridDrawingRotation(drawing: WorkbookGridObject): number {
  return "shape" in drawing ? drawing.shape.rotation ?? 0 : "picture" in drawing ? drawing.picture.rotation ?? 0 : 0;
}

/** @param drawing - Projected line. @param frame - Frame in unscaled worksheet pixels.
 * @param preview - Unpublished line variant. @returns Actual connector ink after the frame transform. */
export function gridConnectorInkBounds(drawing: WorkbookGridObject, frame: DrawingFrame, preview?: WorkbookFloatingShape): DrawingFrameRect | undefined {
  if (!("shape" in drawing) || !drawing.shape.connector) return;
  const ink = drawing.connectorOutline?.(frame.rect.width, frame.rect.height, preview);
  return ink && projectDrawingInkBounds(frame, ink.bounds);
}

/** @param drawing - Projected object. @param frame - Frame in sheet pixels. @param point - Pointer in sheet pixels.
 * @param zoom - Current native viewport scale. @param preview - Current connector direction.
 * @returns Whether visible ink or a regular frame owns this position. */
export function hitGridDrawing(drawing: WorkbookGridObject, frame: DrawingFrame, point: DrawingFramePoint, zoom: number, preview?: WorkbookFloatingShape): boolean {
  const local = frame.rotation ? transformDrawingPoint(drawingFrameRotation(frame, true), point) : point;
  const { x, y, width, height } = frame.rect;
  if ("shape" in drawing && drawing.shape.connector) {
    return drawing.connectorOutline?.(width, height, preview)?.hit(local.x - x, local.y - y, 4 / zoom) ?? false;
  }
  return local.x >= x && local.x < x + width && local.y >= y && local.y < y + height;
}

/** @param drawing - Projected object. @param frame - Frame in sheet pixels. @param preview - Unpublished connector changes.
 * @returns A visible paint bound for viewport culling. */
export function visibleGridDrawingBounds(drawing: WorkbookGridObject, frame: DrawingFrame, preview?: WorkbookFloatingShape): DrawingFrameRect | undefined {
  if ("shape" in drawing && drawing.shape.connector) return gridConnectorInkBounds(drawing, frame, preview);
  if (frame.rect.width <= 0 || frame.rect.height <= 0) return;
  if ("render" in drawing) return gridDrawingRasterBounds(drawing, frame.rect);
  const outline = "shape" in drawing && drawing.shape.style.stroke ? drawing.shape.style.strokeWidth / 2 : 0;
  return rotatedDrawingBounds(frame, outline);
}

/** @param drawing - A raster resource with an optional extended frame. @param anchor - Resolved nominal anchor.
 * @returns The bitmap's rectangle in the same unscaled coordinate space. */
export function gridDrawingRasterBounds({ rasterFrame }: WorkbookGridDrawing, anchor: DrawingFrameRect): DrawingFrameRect {
  if (!rasterFrame) return anchor;
  return { x: anchor.x + rasterFrame.x * anchor.width, y: anchor.y + rasterFrame.y * anchor.height,
    width: rasterFrame.width * anchor.width, height: rasterFrame.height * anchor.height };
}

/** @param skeleton - Native cell geometry. @param drawing - Worksheet drawing. @returns Its unscrolled frame and angle. */
export function drawingFrame(skeleton: SpreadsheetSkeleton, drawing: WorkbookGridObject): DrawingFrame {
  const { from, to } = drawing.anchor;
  const start = skeleton.getNoMergeCellWithCoordByIndex(from.row, from.column, false);
  const end = skeleton.getNoMergeCellWithCoordByIndex(to.row, to.column, false);
  const x = start.startX + from.x, y = start.startY + from.y;
  return { rect: { x, y, width: end.startX + to.x - x, height: end.startY + to.y - y }, rotation: gridDrawingRotation(drawing) };
}

/** @param ends - Native accumulated cell extents. @param value - Sheet coordinate. @returns Cell and its local pixel offset. */
function findMarker(ends: readonly number[], value: number): { index: number; offset: number } {
  let first = 0, last = ends.length;
  while (first < last) {
    const middle = Math.floor((first + last) / 2);
    if (ends[middle]! <= value) first = middle + 1;
    else last = middle;
  }
  // A marker at the final sheet edge belongs to the trailing cell with a full-cell offset.
  const index = Math.max(0, Math.min(first, ends.length - 1));
  return { index, offset: Math.max(0, value - (ends[index - 1] ?? 0)) };
}

/** @param skeleton - Native sheet geometry. @param rect - Unrotated frame in sheet pixels.
 * @param fixedPicture - Whether the extent uses the origin's cell. @returns Ordered cell anchors, including exact offsets. */
export function drawingAnchor(skeleton: SpreadsheetSkeleton, { x, y, width, height }: DrawingFrameRect, fixedPicture = false): WorkbookDrawingAnchor {
  /** @param x - Sheet x. @param y - Sheet y. @returns A marker in worksheet CSS pixels. */
  function point(x: number, y: number): WorkbookDrawingPoint {
    const row = findMarker(skeleton.rowHeightAccumulation, y);
    const column = findMarker(skeleton.columnWidthAccumulation, x);
    return { row: row.index, column: column.index, x: column.offset, y: row.offset };
  }
  const origin = { sheetId: skeleton.worksheet.getSheetId(), from: point(x, y) };
  return fixedPicture ? workbookFixedPictureAnchor(origin, { width, height })
    : { ...origin, to: point(x + width, y + height) };
}

/** @param marker - Worksheet drawing corner. @returns The drawing command's A1 marker with pixel offsets. */
export function drawingCorner({ row, column, x, y }: WorkbookDrawingPoint) {
  return { cell: formatWorkbookColumn(column) + (row + 1), x, y };
}

/** @param picture - Source raster and its image-space crop. @param x - Frame left. @param y - Frame top.
 * @param width - Frame width. @param height - Frame height.
 * @returns Full texture rectangle before clipping and the mirror transform around the frame center. */
export function gridPictureTexture(picture: WorkbookDrawingPicture, x: number, y: number, width: number, height: number) {
  const { crop, flipHorizontal, flipVertical } = picture;
  const fullWidth = crop ? width / (1 - crop.left - crop.right) : width;
  const fullHeight = crop ? height / (1 - crop.top - crop.bottom) : height;
  return {
    rect: { x: x - fullWidth * (crop?.left ?? 0), y: y - fullHeight * (crop?.top ?? 0), width: fullWidth, height: fullHeight },
    transform: flipHorizontal || flipVertical ? {
      a: flipHorizontal ? -1 : 1, b: 0, c: 0, d: flipVertical ? -1 : 1,
      e: flipHorizontal ? 2 * x + width : 0, f: flipVertical ? 2 * y + height : 0
    } : undefined
  };
}
