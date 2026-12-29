import { inkBounds } from "./ink/coverage";
import type { Box, Item } from "./types";

const unit = 384;

/** @param box - Finite bounds. @param limit - Maximum number of touched cells. @param visit - Consumer of each grid address. @returns False when scanning directly is cheaper. */
function cells(box: Box, limit: number, visit: (address: string) => void): boolean {
  const left = Math.floor(box.x / unit),
    top = Math.floor(box.y / unit);
  const w = Math.floor((box.x + box.width) / unit) - left + 1,
    h = Math.floor((box.y + box.height) / unit) - top + 1;
  if (!Number.isSafeInteger(w * h) || w * h > limit || w < 1 || h < 1) return false;
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) visit(left + i + "/" + (top + j));
  return true;
}

/** @param items - Immutable stack. @param bounds - Scene geometry, independent of camera. @returns Lazy index shared by hit testing and drawing. */
function index(items: readonly Item[], bounds: (item: Item) => Box) {
  const buckets = new Map<string, number[]>(),
    wide: number[] = [];
  const extents: Box[] = [];
  items.forEach((item, i) => {
    if (item.isDeleted) return;
    const b = inkBounds(item, bounds(item)),
      pad = Math.max(0, Number(item.strokeWidth ?? 2));
    const extent = { x: b.x - pad, y: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad };
    extents[i] = extent;
    if (
      !cells(extent, 32, (key) => {
        const bucket = buckets.get(key);
        if (bucket) bucket.push(i);
        else buckets.set(key, [i]);
      })
    )
      wide.push(i);
  });
  return (area: Box) => {
    const hits = new Set(wide);
    if (
      !cells(area, 512, (key) => {
        const bucket = buckets.get(key);
        if (bucket) for (const id of bucket) hits.add(id);
      }) ||
      hits.size >= items.length / 2
    )
      return items;
    // Reestablish exact painter order after combining cells and oversized shapes.
    return Array.from(hits)
      .filter(i => {
        const b = extents[i]!;
        return b.x <= area.x + area.width && b.x + b.width >= area.x && b.y <= area.y + area.height && b.y + b.height >= area.y;
      })
      .sort((a, b) => a - b)
      .map((i) => items[i]!);
  };
}

const views = new WeakMap<readonly Item[], ReturnType<typeof index> | null>();

/** @param items - Immutable stack. @param region - Coarse query. @param bounds - Scene projection.
 * @returns Ordered candidates for a subsequent exact test. Transient previews pay no index construction cost. */
export function candidates(items: readonly Item[], region: Box, bounds: (item: Item) => Box): readonly Item[] {
  if (items.length < 512) return items;
  let find = views.get(items);
  if (find === undefined) {
    views.set(items, null);
    return items;
  }
  if (!find) {
    find = index(items, bounds);
    views.set(items, find);
  }
  return find(region);
}
