import { whiteboardRecord } from "@quirekit/whiteboard";
import { brushOf } from "../model/brush";
import { contours, inkMask, inkPath } from "../model/mask";
import { path as samples } from "../model/geometry";
import type { Box, Item, Point } from "../model/types";

const clips = new WeakMap<Item, Path2D>();
/** Only the active preview has a cell. A committed stroke carries its own visible outline. */
export const previewCells = new WeakMap<Item, Box>();

/** @param item - Fragment. @returns Whether the mask alone describes all the painted pixels. */
export function solidInk(item: Item): boolean {
  const mask = inkMask(item);
  if(mask && whiteboardRecord(item.customData) && item.customData.quirekitExtensionBrush)return true;
  const brush = brushOf(item);
  return (
    (!mask || (mask.brush === brush && mask.width === Number(item.strokeWidth ?? 2))) &&
    ["pen", "marker", "highlighter", "brush", "inkWash", "fountain"].includes(brush) &&
    item.strokeStyle !== "dashed" &&
    item.strokeStyle !== "dotted"
  );
}

/** @param ctx - Unrotated local scene. @param item - Original stroke or fragment.
 * @returns Samples for the next drawing pass, or undefined if a solid fragment is already painted.
 */
export function preparePath(ctx: CanvasRenderingContext2D, item: Item): Point[] | undefined {
  const mask = inkMask(item);
  const cell = previewCells.get(item);
  if (cell) {
    ctx.beginPath();
    ctx.rect(cell.x, cell.y, cell.width, cell.height);
    ctx.clip();
  }
  if (!mask) return samples(item);
  let path = clips.get(item);
  if (!path) {
    path = new Path2D(inkPath(contours(item)));
    clips.set(item, path);
  }
  if (solidInk(item)) {
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fill(path, "evenodd");
    return;
  }
  ctx.clip(path, "evenodd");
  const points = samples(item);
  if (mask.w !== item.width || mask.h !== item.height) {
    // Replay textured ink at its original sampling scale, then transform it with the visible fragment.
    const sx = item.width / mask.w,
      sy = item.height / mask.h;
    ctx.translate(item.x, item.y);
    ctx.scale(sx, sy);
    for (const point of points) {
      point.x = (point.x - item.x) / sx;
      point.y = (point.y - item.y) / sy;
    }
  }
  return points;
}
