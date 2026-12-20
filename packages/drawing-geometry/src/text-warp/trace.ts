import type { DrawingGeometryPoint as Point, DrawingGeometrySegment as Segment } from "../evaluation/types";

// Ordered intersections with top, right, bottom and left edges. Inside stays
// on the right, so counter contours have the opposite winding to their shells.
const pairs = [[], [0, 3], [1, 0], [1, 3], [2, 1], [0, 3, 2, 1], [2, 0], [2, 3],
  [3, 2], [0, 2], [1, 0, 3, 2], [1, 2], [3, 1], [0, 1], [3, 0], []];

/**
 * Compresses the chain at subpixel tolerance so long flat strokes need few vertices.
 * @param points - Closed chain with a repeated first point.
 * @param start - Inclusive first sample index.
 * @param end - Inclusive last sample index.
 * @param out - Output path.
 * @param depth - Subdivision budget.
 */
function reduce(points: Point[], start: number, end: number, out: Segment[], depth: number): void {
  const p = points[start]!, q = points[end]!, dx = q.x - p.x, dy = q.y - p.y;
  const length = dx * dx + dy * dy;
  let max = 0.22 ** 2, at = -1;
  for (let i = start + 1; i < end && depth > 0; i++) {
    const x = points[i]!.x - p.x, y = points[i]!.y - p.y;
    const t = length === 0 ? 0 : Math.min(1, Math.max(0, (x * dx + y * dy) / length));
    const error = (x - t * dx) ** 2 + (y - t * dy) ** 2;
    if (error > max) { max = error; at = i; }
  }
  if (at < 0) out.push({ kind: "line-to", point: q });
  else {
    reduce(points, start, at, out, depth - 1);
    reduce(points, at, end, out, depth - 1);
  }
}

/**
 * Reconstructs the half-coverage isolines of one monochrome glyph. Shared
 * pixel edges have integer ids, so connectivity does not depend on rounding.
 * @param pixels - RGBA samples, including a clear one-pixel border.
 * @param width - Raster width.
 * @param height - Raster height.
 * @returns Closed contours in pixel coordinates or undefined for unsafe or clipped ink.
 */
export function traceDrawingWarpInk(pixels: Uint8ClampedArray, width: number, height: number): Segment[] | undefined {
  if (!(width > 1 && height > 1 && width * height <= 131072 && width * height * 4 === pixels.length)) return undefined;
  const links = new Map<number, number>();
  /** @param i - Linear pixel index. @returns Whether this sample is inside the glyph. */
  const bit = (i: number) => pixels[4 * i + 3]! >= 128 ? 1 : 0;
  for (let y = 0; y < height - 1; y++) for (let x = 0; x < width - 1; x++) {
    const i = width * y + x;
    const edges = pairs[bit(i) + 2 * bit(i + 1) + 4 * bit(i + width + 1) + 8 * bit(i + width)]!;
    if (!edges.length) continue;
    const ids = [i * 2, i * 2 + 3, (i + width) * 2, i * 2 + 1];
    for (let e = 0; e < edges.length; e += 2) links.set(ids[edges[e]!]!, ids[edges[e + 1]!]!);
    if (links.size > 16000) return undefined;
  }
  const result: Segment[] = [];
  for (const first of links.keys()) {
    const points: Point[] = [];
    let edge = first;
    do {
      const index = edge >> 1, vertical = edge & 1;
      const a = pixels[4 * index + 3]!, b = pixels[4 * (index + (vertical ? width : 1)) + 3]!;
      const t = (127.5 - a) / (b - a);
      points.push({ x: index % width + 0.5 + (vertical ? 0 : t), y: Math.floor(index / width) + 0.5 + (vertical ? t : 0) });
      const next = links.get(edge);
      if (next === undefined) return undefined;
      links.delete(edge);
      edge = next;
    } while (edge !== first);
    result.push({ kind: "move-to", point: points[0]! });
    points.push(points[0]!);
    reduce(points, 0, points.length - 1, result, 18);
    result.pop();
    result.push({ kind: "close-path" });
  }
  return result.length ? result : undefined;
}
