import { drawingFrameRotation, type DrawingFrame, type DrawingFrameRect } from "@quirekit/drawing-geometry";
import type { UniverRenderingContext } from "@univerjs/preset-sheets-core";
import type { WorkbookFloatingShape } from "@quirekit/workbook";
import type { WorkbookGridObject } from "../../types";
import { gridDrawingRasterBounds, gridPictureTexture } from "./geometry";

/** @param ctx - Clipped native worksheet canvas. @param drawing - The artwork at this position.
 * @param frame - Its unrotated worksheet frame. @param bitmap - Ready chart or picture raster, if available.
 * @param preview - Unpublished geometry for a vector object. */
export function paintGridDrawingFrame(ctx: UniverRenderingContext, drawing: WorkbookGridObject, frame: DrawingFrame,
  bitmap: CanvasImageSource | undefined, preview?: WorkbookFloatingShape): void {
  const { x, y, width, height } = frame.rect;
  if (!("render" in drawing)) {
    ctx.save();
    if (frame.rotation) {
      const { a, b, c, d, e, f } = drawingFrameRotation(frame);
      ctx.transform(a, b, c, d, e, f);
    }
    if ("shape" in drawing) drawing.paint(ctx, x, y, width, height, preview);
    else if (bitmap) {
      const { rect, transform } = gridPictureTexture(drawing.picture, x, y, width, height);
      if (transform) ctx.transform(transform.a, transform.b, transform.c, transform.d, transform.e, transform.f);
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();
      ctx.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height);
    }
    ctx.restore();
    return;
  }
  if (!bitmap) return;
  if (drawing.hasOwnFrame) {
    const rect = gridDrawingRasterBounds(drawing, frame.rect);
    ctx.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height);
    return;
  }
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(x, y, width, height);
  ctx.drawImage(bitmap, x, y, width, height);
  ctx.strokeStyle = "#D7DCE3";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, width - 1), Math.max(0, height - 1));
}

/** @param ctx - Sheet-space canvas. @param bounds - Combined ink extent of one focused group.
 * @param zoom - Current viewport scale. @param outline - Theme focus color. */
export function paintGridDrawingGroupFocus(ctx: UniverRenderingContext, { x, y, width, height }: DrawingFrameRect, zoom: number, outline: string): void {
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2 / zoom;
  const inset = 2 / zoom;
  ctx.strokeRect(x - inset, y - inset, width + inset * 2, height + inset * 2);
}

/** @param ctx - Native worksheet canvas. @param frame - Source drawing frame before rotation.
 * @param zoom - View scale. @param outline - Theme color for the pending move. */
export function paintGridDrawingCut(ctx: UniverRenderingContext, frame: DrawingFrame, zoom: number, outline: string): void {
  const { x, y, width, height } = frame.rect;
  ctx.save();
  if (frame.rotation) {
    const { a, b, c, d, e, f } = drawingFrameRotation(frame);
    ctx.transform(a, b, c, d, e, f);
  }
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2 / zoom;
  ctx.setLineDash([5 / zoom, 3 / zoom]);
  const inset = 3 / zoom;
  ctx.strokeRect(x - inset, y - inset, width + inset * 2, height + inset * 2);
  ctx.restore();
}
