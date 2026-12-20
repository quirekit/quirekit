import type { DrawingWarpBox } from "./types";

/**
 * Collect contiguous style spans in paint order. A compound path gives crossing
 * contours one parity calculation. Disjoint solid glyphs keep their own bounds.
 * @param items - Glyphs in their original paint order, including spaces.
 * @param adjacent - Whether neighbors share a line, a paint and a coordinate space.
 * @param bounds - Projected ink bounds, absent for spaces.
 * @param continuous - Paints such as gradients that need the whole span's bounds.
 * @returns Paint groups without reordering glyphs or crossing a style boundary.
 */
export function drawingWarpPaintGroups<T>(items: readonly T[], adjacent: (a: T, b: T) => boolean,
  bounds: (item: T) => DrawingWarpBox | undefined, continuous?: (item: T) => boolean): T[][] {
  const groups: T[][] = [];
  for (let start = 0; start < items.length;) {
    let end = start;
    let compound = continuous?.(items[start]!) ?? false;
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    while (end < items.length && (end === start || adjacent(items[end - 1]!, items[end]!))) {
      const box = compound ? undefined : bounds(items[end]!);
      end++;
      if (!box) continue;
      // A conservative span box avoids pairwise tests on long runs. False
      // positives only batch disjoint contours with identical paint.
      const x = box.x + box.width, y = box.y + box.height;
      compound = Math.min(x, right) - Math.max(left, box.x) > 1e-6
        && Math.min(y, bottom) - Math.max(top, box.y) > 1e-6;
      left = Math.min(left, box.x);
      top = Math.min(top, box.y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
    if (compound) groups.push(items.slice(start, end));
    else for (let i = start; i < end; i++) groups.push([items[i]!]);
    start = end;
  }
  return groups;
}
