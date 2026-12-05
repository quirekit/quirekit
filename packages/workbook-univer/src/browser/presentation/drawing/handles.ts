import { drawingFrameRotation, transformDrawingPoint, type DrawingFrame, type DrawingFramePoint,
  type DrawingResizeHandle } from "@quirekit/drawing-geometry";
import type { UniverRenderingContext } from "@univerjs/preset-sheets-core";
import { gridConnectorHandles } from "./connector";
import type { GridConnectorSite, GridDrawingHandle } from "./types";
import type { WorkbookFloatingShape } from "@quirekit/workbook";
import type { WorkbookGridObject } from "../../types";

const handles = ["north-west", "north", "north-east", "east", "south-east", "south", "south-west", "west"] as const;
const rotationGap = 22;

/** @param handle - Selected resizing edge. @returns Motion directions on the local x and y axes. */
export function drawingHandleAxes(handle: DrawingResizeHandle): readonly [number, number] {
  return [handle.includes("west") ? -1 : handle.includes("east") ? 1 : 0,
    handle.includes("north") ? -1 : handle.includes("south") ? 1 : 0];
}

/** @param frame - Selected object bounds. @param cornersOnly - Edge handles are omitted for pictures.
 * @returns Resize coordinates in the same sheet space as the current pointer. */
function resizePoints(frame: DrawingFrame, cornersOnly: boolean) {
  const { x, y, width, height } = frame.rect;
  const rotation = drawingFrameRotation(frame);
  return handles.flatMap(handle => {
    const [across, down] = drawingHandleAxes(handle);
    if (cornersOnly && (!across || !down)) return [];
    const point = transformDrawingPoint(rotation, { x: x + (across + 1) * width / 2, y: y + (down + 1) * height / 2 });
    return [{ handle, ...point }];
  });
}

/** @param frame - Selected frame. @param zoom - CSS pixels per sheet pixel. @returns Rotation grip and connector in sheet coordinates. */
function rotationPoint(frame: DrawingFrame, zoom: number) {
  const { x, y, width, height } = frame.rect;
  const rotation = drawingFrameRotation(frame);
  const middle = x + width / 2, gap = rotationGap / zoom;
  const above = transformDrawingPoint(rotation, { x: middle, y: y - gap });
  // Keep a grip available when the upper edge is near the worksheet origin.
  return above.x >= 8 / zoom && above.y >= 8 / zoom
    ? { grip: above, edge: transformDrawingPoint(rotation, { x: middle, y }) }
    : { grip: transformDrawingPoint(rotation, { x: middle, y: y + height + gap }),
        edge: transformDrawingPoint(rotation, { x: middle, y: y + height }) };
}

/** @param drawing - Chosen drawing layer resource. @param frame - Current frame in sheet space. @param point - Pointer in sheet space.
 * @param zoom - Current screen scale. @param preview - Resolved connector direction.
 * @returns The handle owning the point, if any. */
export function drawingHandle(drawing: WorkbookGridObject, frame: DrawingFrame, point: DrawingFramePoint, zoom: number, preview?: WorkbookFloatingShape): GridDrawingHandle | undefined {
  if ("shape" in drawing && drawing.shape.connector) {
    return gridConnectorHandles(preview ?? drawing.shape, frame).find(marker => Math.hypot(marker.x - point.x, marker.y - point.y) <= 7 / zoom)?.handle;
  }
  return frameHandle(frame, point, zoom, "picture" in drawing, !("render" in drawing));
}

/** @param frame - Complete oriented group frame. @param point - Sheet pointer. @param zoom - Viewport scale.
 * @returns The group's rotation grip or proportional resize corner at that point. */
export function drawingGroupHandle(frame: DrawingFrame, point: DrawingFramePoint, zoom: number) {
  return frameHandle(frame, point, zoom, true, true);
}

/** @param frame - Selected frame. @param point - Sheet pointer. @param zoom - Viewport scale.
 * @param cornersOnly - Only proportional corner handles. @param rotatable - Whether to check the rotation grip.
 * @returns The frame grip at this position. */
function frameHandle(frame: DrawingFrame, point: DrawingFramePoint, zoom: number, cornersOnly: boolean,
  rotatable: boolean): DrawingResizeHandle | "rotate" | undefined {
  if (frame.rect.width <= 0 || frame.rect.height <= 0) return;
  if (rotatable) {
    const { grip } = rotationPoint(frame, zoom);
    if (Math.hypot(grip.x - point.x, grip.y - point.y) <= 9 / zoom) return "rotate";
  }
  const hit = 6 / zoom;
  return resizePoints(frame, cornersOnly).find(marker => Math.abs(marker.x - point.x) <= hit && Math.abs(marker.y - point.y) <= hit)?.handle;
}

/** @param ctx - Sheet-space drawing surface. @param drawing - Object being manipulated. @param frame - Accepted or preview frame.
 * @param zoom - Current viewport scale. @param outline - Theme focus color. @param handlesVisible - Whether the object can be changed.
 * @param phantom - Draw a translucent position preview for moves and resizes.
 * @param preview - Transient connector direction or preset adjustments. */
export function paintDrawingSelection(ctx: UniverRenderingContext, drawing: WorkbookGridObject, frame: DrawingFrame, zoom: number,
  outline: string, handlesVisible: boolean, phantom: boolean, preview?: WorkbookFloatingShape): void {
  if ("shape" in drawing && drawing.shape.connector) {
    paintConnectorHandles(ctx, preview ?? drawing.shape, frame, zoom, outline, handlesVisible);
    return;
  }
  paintFrameSelection(ctx, frame, zoom, outline, handlesVisible, "picture" in drawing, !("render" in drawing), phantom);
}

/** @param ctx - Worksheet canvas. @param frame - Complete oriented group frame. @param zoom - Viewport scale.
 * @param outline - Theme focus color. @param editable - Whether the user can transform the group. */
export function paintDrawingGroupSelection(ctx: UniverRenderingContext, frame: DrawingFrame, zoom: number, outline: string, editable: boolean): void {
  paintFrameSelection(ctx, frame, zoom, outline, editable, true, true, false);
}

/** @param ctx - Worksheet canvas. @param frame - Selected object or group. @param zoom - Viewport scale. @param outline - Theme color.
 * @param handlesVisible - Whether to show controls. @param cornersOnly - Only proportional corners.
 * @param rotatable - Whether the frame has a rotation handle. @param phantom - Whether to show a resize ghost. */
function paintFrameSelection(ctx: UniverRenderingContext, frame: DrawingFrame, zoom: number, outline: string,
  handlesVisible: boolean, cornersOnly: boolean, rotatable: boolean, phantom: boolean): void {
  const { x, y, width, height } = frame.rect;
  if (width <= 0 || height <= 0) return;
  ctx.strokeStyle = outline;
  ctx.fillStyle = outline;
  ctx.lineWidth = 2 / zoom;
  ctx.save();
  if (frame.rotation) {
    const { a, b, c, d, e, f } = drawingFrameRotation(frame);
    ctx.transform(a, b, c, d, e, f);
  }
  if (phantom) {
    ctx.fillStyle = "rgba(8, 127, 102, 0.10)";
    ctx.fillRect(x, y, width, height);
  }
  ctx.strokeRect(x + 1 / zoom, y + 1 / zoom, Math.max(0, width - 2 / zoom), Math.max(0, height - 2 / zoom));
  ctx.restore();
  if (!handlesVisible) return;
  const size = 7 / zoom;
  for (const { x, y } of resizePoints(frame, cornersOnly)) ctx.fillRect(x - size / 2, y - size / 2, size, size);
  if (!rotatable) return;

  const { grip, edge } = rotationPoint(frame, zoom);
  ctx.lineWidth = 1.5 / zoom;
  ctx.beginPath();
  ctx.moveTo(edge.x, edge.y);
  ctx.lineTo(grip.x, grip.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(grip.x, grip.y, 6 / zoom, 0, 2 * Math.PI);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.stroke();
}

/** @param ctx - Worksheet canvas. @param shape - Directed stroke. @param frame - Active local frame.
 * @param zoom - Applied scale. @param outline - Theme focus paint. @param editable - Whether the handles accept gestures. */
function paintConnectorHandles(ctx: UniverRenderingContext, shape: WorkbookFloatingShape, frame: DrawingFrame, zoom: number,
  outline: string, editable: boolean): void {
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5 / zoom;
  for (const { x, y, handle } of gridConnectorHandles(shape, frame)) {
    if (typeof handle === "number" && !editable) continue;
    ctx.beginPath();
    if (typeof handle === "number") {
      const radius = 5 / zoom;
      ctx.moveTo(x - radius, y);
      ctx.lineTo(x, y - radius);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius);
      ctx.closePath();
      ctx.fillStyle = "#F5C65C";
    } else {
      ctx.arc(x, y, 4 / zoom, 0, 2 * Math.PI);
      const attached = handle === "connector-start" ? shape.connector?.startConnection : shape.connector?.endConnection;
      ctx.fillStyle = attached ? outline : "#FFFFFF";
    }
    ctx.fill();
    ctx.stroke();
  }
}

/** @param ctx - Worksheet canvas. @param sites - Nearby shape connection points.
 * @param snapped - Point selected by the current pointer. @param zoom - Viewport scale. @param outline - Theme focus paint. */
export function paintGridConnectionSites(ctx: UniverRenderingContext, sites: readonly GridConnectorSite[], snapped: GridConnectorSite | undefined,
  zoom: number, outline: string): void {
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5 / zoom;
  for (const site of sites) {
    const active = site === snapped;
    ctx.beginPath();
    ctx.arc(site.x, site.y, (active ? 6 : 3) / zoom, 0, 2 * Math.PI);
    ctx.fillStyle = active ? outline : "#FFFFFF";
    ctx.fill();
    ctx.stroke();
  }
}
