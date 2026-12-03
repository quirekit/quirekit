import type { ICellRenderContext } from "@univerjs/core";
import type { GridCellImageThumbnail } from "./types";

/** @param ctx - Worksheet canvas clipped by the active Univer viewport.
 * @param info - Render callback geometry in worksheet coordinates.
 * @param image - Decoded, orientation-correct image, or null for an unreadable raster. */
export function paintGridCellImage(ctx: CanvasRenderingContext2D, info: ICellRenderContext, image: GridCellImageThumbnail | null): void {
  const { startX, startY, endX, endY } = info.primaryWithCoord;
  const width = endX - startX - 4;
  const height = endY - startY - 4;
  if (width <= 0 || height <= 0) return;
  const x = (startX + endX) / 2;
  const y = (startY + endY) / 2;
  if (!image) {
    if (height < 14) return;
    ctx.save();
    ctx.font = "12px sans-serif";
    ctx.fillStyle = "#566376";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("图片无法加载", x, y, width);
    ctx.restore();
    return;
  }
  const scale = Math.min(1, width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  ctx.drawImage(image.bitmap, x - drawWidth / 2, y - drawHeight / 2, drawWidth, drawHeight);
}
