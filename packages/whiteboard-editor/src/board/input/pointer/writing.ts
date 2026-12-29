import { FillRule, intersectD } from "clipper2-ts";
import { maskStroke } from "../../extensions/ink";
import { rawBounds } from "../../model/geometry";
import { inkMask } from "../../model/mask";
import type { Box, Item, Point } from "../../model/types";
import { inkShape } from "../eraser/shape";

/** @param cells - Scene rectangles in registration order. @param start - Pen-down position.
 * @returns The first matching cell. Shared edges belong to the cell on the right or below.
 */
export function cellAt(cells: Iterable<Box>, start: Point): Box | undefined {
  for (const cell of cells) {
    if (start.x >= cell.x && start.x < cell.x + cell.width && start.y >= cell.y && start.y < cell.y + cell.height)
      return cell;
  }
}

/** @param cell - Cell chosen at pen down. @param a - Last retained sample. @param b - Next sample.
 * @returns The first exit point, or undefined if the segment stays inside the cell.
 */
export function exitPoint(cell: Box, a: Point, b: Point): Point | undefined {
  const right = cell.x + cell.width, bottom = cell.y + cell.height;
  if (b.x >= cell.x && b.x <= right && b.y >= cell.y && b.y <= bottom) return;
  // Interpolate along the sampled segment. Clamping each axis separately would bend diagonal strokes.
  const dx = b.x - a.x, dy = b.y - a.y;
  const tx = dx === 0 ? Infinity : ((dx > 0 ? right : cell.x) - a.x) / dx;
  const ty = dy === 0 ? Infinity : ((dy > 0 ? bottom : cell.y) - a.y) / dy;
  const t = Math.min(tx, ty);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** @param item - Completed, unrotated ink. @param cell - Scene rectangle captured at pen down.
 * @returns Portable visible ink, or nothing if a custom brush painted entirely outside the cell.
 */
export function clipStroke(item: Item, cell: Box): Item | undefined {
  const { x, y } = cell, right = x + cell.width, bottom = y + cell.height;
  // Generated brushes already have tight contours. Native strokes need space for the widest pressure tip.
  const box = rawBounds(item);
  const pad = inkMask(item) ? 0 : Number(item.strokeWidth ?? 2) * 2 + 1;
  if (box.x - pad >= x && box.y - pad >= y && box.x + box.width + pad <= right && box.y + box.height + pad <= bottom)
    return item;
  const outline = inkShape(item);
  if (outline.every(ring => ring.every(p => p.x >= x && p.x <= right && p.y >= y && p.y <= bottom))) return item;
  const frame = [{ x, y }, { x: right, y }, { x: right, y: bottom }, { x, y: bottom }];
  const visible = intersectD(outline, [frame], FillRule.EvenOdd, 3);
  if (!visible.length) return;
  return maskStroke(item, visible);
}
