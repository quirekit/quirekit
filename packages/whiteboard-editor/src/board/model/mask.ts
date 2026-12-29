import { whiteboardRecord } from "@quirekit/whiteboard";
import { brushes } from "./brush";
import type { InkMask, Item, Point } from "./types";

/** @param length - Source extent in one dimension. @returns Bound with rounding slack capped for tiny fragments. */
function edge(length: number): number {
  return length + Math.min(length, 1) * 1e-6;
}

const masks = new WeakMap<Item, InkMask | null>();

/** @param item - Scene element including untrusted imports.
 * @returns Local ink contours. Never pass unchecked path strings into SVG or Canvas.
 */
export function inkMask(item: Item): InkMask | undefined {
  if (item.type !== "freedraw" || !whiteboardRecord(item.customData)) return;
  const raw = item.customData.quirekitInkMask;
  if (!raw) return;
  const cached = masks.get(item);
  if (cached !== undefined) return cached ?? undefined;
  if (!whiteboardRecord(raw)) return;
  const { w, h, width, brush } = raw;
  const valid =
    item.width > 0 &&
    item.height > 0 &&
    brushes.some(name => name === brush) &&
    typeof width === "number" &&
    width >= 0 &&
    width <= 2e7 &&
    typeof w === "number" &&
    w > 0 &&
    w <= 2e7 &&
    typeof h === "number" &&
    h > 0 &&
    h <= 2e7 &&
    item.width / w > 0 &&
    item.height / h > 0 &&
    Number.isFinite(item.width / w) &&
    Number.isFinite(item.height / h) &&
    Array.isArray(raw.rings) &&
    raw.rings.length &&
    raw.rings.every(
      ring =>
        Array.isArray(ring) &&
        ring.length >= 6 &&
        ring.length % 2 === 0 &&
        ring.every((n, i) => typeof n === "number" && n >= 0 && n <= edge(i % 2 ? h : w))
    );
  const mask = valid ? (raw as InkMask) : undefined;
  masks.set(item, mask ?? null);
  return mask;
}

const projected = new WeakMap<Item, Point[][]>();

/** @param item - Fragment with its current translation and scale. @returns Visible contours before rotation. */
export function contours(item: Item): Point[][] {
  const cached = projected.get(item);
  if (cached) return cached;
  const mask = inkMask(item);
  if (!mask) return [];
  const sx = item.width / mask.w,
    sy = item.height / mask.h;
  const paths = mask.rings.map(ring => {
    const path: Point[] = [];
    for (let i = 0; i < ring.length; i += 2) path.push({ x: item.x + ring[i]! * sx, y: item.y + ring[i + 1]! * sy });
    return path;
  });
  projected.set(item, paths);
  return paths;
}

/** @param paths - Closed contours with optional holes. @param point - Probe in their coordinate space.
 * @param padding - Additional distance from a painted edge. @returns Even-odd fill or edge hit.
 */
export function containsInk(paths: Point[][], point: Point, padding = 0): boolean {
  let inside = false;
  for (const ring of paths) {
    let a = ring[ring.length - 1]!;
    for (const b of ring) {
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const px = point.x - a.x,
        py = point.y - a.y;
      const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
      if ((px - t * dx) ** 2 + (py - t * dy) ** 2 <= padding * padding) return true;
      if (a.y > point.y !== b.y > point.y && px < (py * dx) / dy) inside = !inside;
      a = b;
    }
  }
  return inside;
}

/** @param rings - Visible polygons. @returns A numeric path shared by Canvas and SVG. */
export function inkPath(rings: Point[][]): string {
  return rings.map(ring => "M" + ring.map(p => p.x + " " + p.y).join("L") + "Z").join("");
}
