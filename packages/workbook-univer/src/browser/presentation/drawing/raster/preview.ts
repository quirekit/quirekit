import type { DrawingFrame } from "@quirekit/drawing-geometry";
import type { UniverRenderingContext } from "@univerjs/preset-sheets-core";
import type { WorkbookFloatingShape } from "@quirekit/workbook";
import type { createGridImageThumbnails } from "../../image/thumbnail";
import { paintGridDrawingFrame } from "../paint";
import type { WorkbookGridDrawing, WorkbookGridOptions } from "../../../types";
import type { DrawingResource } from "../types";

/**
 * Limits raster work to two visible drawings at a time for one worksheet layer.
 * @param options - Source of the host document and error handler.
 * @param bitmaps - Per-workbook thumbnail cache for embedded pictures.
 * @param signal - Disposal of this layer invalidates every outstanding decode.
 * @param repaint - Invalidate the layer when another thumbnail slot becomes available.
 * @returns Nonblocking frame painter that uses the current decoded preview.
 */
export function createDrawingPreviews(
  options: WorkbookGridOptions,
  bitmaps: ReturnType<typeof createGridImageThumbnails>,
  signal: AbortSignal,
  repaint: () => void
) {
  let pending = 0;

  /** @param resource - Drawing becoming visible. @param drawing - Its rasterizer. @param width - Layout width. @param height - Layout height. */
  async function prepare(resource: DrawingResource, drawing: WorkbookGridDrawing, width: number, height: number): Promise<void> {
    resource.image = "pending";
    pending++;
    try {
      const source = await drawing.render(width, height, signal);
      if (signal.aborted) return;
      if (!source.startsWith("data:image/png;base64,")) throw new Error("无效的绘图预览图像。");
      const image = options.parent.ownerDocument.createElement("img");
      image.src = source;
      await image.decode();
      if (!signal.aborted) resource.image = image;
    } catch (error) {
      if (signal.aborted) return;
      resource.image = "unavailable";
      options.onError(new Error("有一个原生绘图对象未能显示。", { cause: error }));
    } finally {
      pending--;
      if (!signal.aborted) repaint();
    }
  }

  /** @param ctx - Clipped native worksheet canvas. @param resource - Drawing and its cached media.
   * @param frame - Rectangle before rotation, in sheet coordinates. @param preview - Unpublished line direction or guides. */
  return function paintFrame(ctx: UniverRenderingContext, resource: DrawingResource, frame: DrawingFrame, preview?: WorkbookFloatingShape): void {
    const { drawing } = resource;
    if ("render" in drawing) {
      if (resource.image === undefined && pending < 2) void prepare(resource, drawing, frame.rect.width, frame.rect.height);
      const image = typeof resource.image === "string" ? undefined : resource.image;
      paintGridDrawingFrame(ctx, drawing, frame, image);
      return;
    }
    const bitmap = "picture" in drawing ? bitmaps.get(drawing.picture.asset)?.bitmap : undefined;
    paintGridDrawingFrame(ctx, drawing, frame, bitmap, preview);
  };
}
