import { inkBounds, visibleInk } from "../model/ink/coverage";
import { isQuadratic, pathIntersects } from "../model/curves";
import { boxOf, center, hit, intersects, path, rotate } from "../model/geometry";
import type { Box, Item, Point } from "../model/types";

/** @param a - Segment start. @param b - End. @param box - Padded marquee. @returns Whether the finite segment enters both box intervals simultaneously. */
function crosses(a: Point, b: Point, box: Box): boolean {
  let low = 0,
    high = 1;
  for (const axis of ["x", "y"] as const) {
    const d = b[axis] - a[axis],
      min = box[axis] - a[axis],
      max = min + (axis === "x" ? box.width : box.height);
    if (!d) {
      if (min > 0 || max < 0) return false;
      continue;
    }
    low = Math.max(low, Math.min(min / d, max / d));
    high = Math.min(high, Math.max(min / d, max / d));
    if (low > high) return false;
  }
  return true;
}

/** @param item - Original scene item. @param box - Selection rectangle. @returns Whether to expand this root's group and children. */
export function marqueeHit(item: Item, box: Box): boolean {
  if (item.isDeleted || item.containerId) return false;
  const bounds = inkBounds(item, boxOf(item));
  const contained =
    bounds.x >= box.x &&
    bounds.y >= box.y &&
    bounds.x + bounds.width <= box.x + box.width &&
    bounds.y + bounds.height <= box.y + box.height;
  // Expanding a frame selects its whole subtree. Merely drawing inside it must leave siblings alone.
  if (contained || item.type === "frame" || item.type === "magicframe") return contained;
  if (!Array.isArray(item.points)) return intersects(bounds, box);
  const pad = Number(item.strokeWidth ?? 1) / 2;
  const region = { x: box.x - pad, y: box.y - pad, width: box.width + 2 * pad, height: box.height + 2 * pad };
  if (!intersects(bounds, region)) return false;
  const rings = visibleInk(item);
  if (rings) {
    if (!intersects(bounds, box)) return false;
    if (hit(item, box, 0)) return true;
    const pivot = center(bounds);
    return rings.some(ring => {
      const points = ring.map(p => rotate(p, pivot, Number(item.angle ?? 0)));
      return points.some((p, i) => crosses(p, points[(i + 1) % points.length]!, box));
    });
  }
  const pivot = center(bounds);
  const points = path(item).map(p => (item.angle ? rotate(p, pivot, Number(item.angle)) : p));
  return pathIntersects(points, item.type === "freedraw" || !!item.roundness, isQuadratic(item), region, 1 / 8, (a, b) =>
    crosses(a, b, region)
  );
}
