import type { DrawingGeometryPoint as Point, DrawingGeometrySegment as Segment } from "../evaluation/types";
import { projectDrawingWarpPoint } from "./projection";
import type { DrawingWarpBox, DrawingWarpGeometry } from "./types";

/** @param a - First point. @param b - Next point. @returns Their midpoint. */
function mid(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * @param points - Control polygon including both endpoints.
 * @returns Two Bézier control polygons of the original degree at t = 1/2.
 */
function split(points: Point[]): [Point[], Point[]] {
  const a = points[0]!, b = points[1]!, ab = mid(a, b);
  if (points.length === 2) return [[a, ab], [ab, b]];
  const c = points[2]!, bc = mid(b, c), abc = mid(ab, bc);
  if (points.length === 3) return [[a, ab, abc], [abc, bc, c]];
  const d = points[3]!, cd = mid(c, d), bcd = mid(bc, cd), m = mid(abc, bcd);
  return [[a, ab, abc, m], [m, bcd, cd, d]];
}

/**
 * @param points - Line, quadratic or cubic with its start point.
 * @param t - Parameter in the original curve, independent of arc length.
 * @returns A sample on that curve.
 */
function sample(points: Point[], t: number): Point {
  const s = 1 - t;
  const a = points[0]!, b = points[1]!, c = points[2], d = points[3];
  if (!c) return { x: s * a.x + t * b.x, y: s * a.y + t * b.y };
  if (!d) return { x: s * s * a.x + 2 * s * t * b.x + t * t * c.x, y: s * s * a.y + 2 * s * t * b.y + t * t * c.y };
  const p = s * s * s, q = 3 * s * s * t, r = 3 * s * t * t, u = t * t * t;
  return { x: p * a.x + q * b.x + r * c.x + u * d.x, y: p * a.y + q * b.y + r * c.y + u * d.y };
}

/**
 * @param geometry - Resolved pair of boundaries for each band.
 * @param band - Pair used by this glyph.
 * @param bounds - Normalization frame relative to the glyph baseline.
 * @param segments - Finite glyph contours, including counters.
 * @param limit - Remaining output operations across the whole text body.
 * @returns Warped contours or undefined to let the host fall back atomically.
 */
export function subdivideWarpInk(geometry: DrawingWarpGeometry, band: number, bounds: DrawingWarpBox,
  segments: readonly Segment[], limit: number): Segment[] | undefined {
  const result: Segment[] = [];
  /** @param p - Glyph point. @returns Point in the text frame. */
  function project(p: Point): Point {
    return projectDrawingWarpPoint(geometry, band, (p.x - bounds.x) / bounds.width, (p.y - bounds.y) / bounds.height);
  }
  /**
   * Compare the warped stroke with the stroke through warped controls.
   * Quarter points catch waves and folds with coincident midpoints.
   * @param src - Original polygon.
   * @param depth - Remaining bisections.
   * @param closing - The final straight piece can be represented by close-path.
   * @returns Whether all required pieces fit.
   */
  function append(src: Point[], depth: number, closing: boolean): boolean {
    if (result.length >= limit) return false;
    const dst = src.map(project);
    if (depth && !src.every(p => p.x === src[0]!.x)) {
      for (const t of [0.5, 0.25, 0.75]) {
        const exact = project(sample(src, t)), fitted = sample(dst, t);
        if (Math.hypot(exact.x - fitted.x, exact.y - fitted.y) <= 0.05) continue;
        const [left, right] = split(src);
        return append(left, depth - 1, false) && append(right, depth - 1, closing);
      }
    }
    if (closing) result.push({ kind: "close-path" });
    else if (dst.length === 2) result.push({ kind: "line-to", point: dst[1]! });
    else if (dst.length === 3) result.push({ kind: "quadratic-curve-to", control: dst[1]!, point: dst[2]! });
    else result.push({ kind: "bezier-curve-to", control1: dst[1]!, control2: dst[2]!, point: dst[3]! });
    return true;
  }

  // The implicit closing edge must follow the same envelope as explicit lines.
  let origin: Point | undefined, prev: Point | undefined;
  for (const s of segments) {
    if (result.length >= limit) return undefined;
    if (s.kind === "move-to") {
      origin = prev = s.point;
      result.push({ kind: s.kind, point: project(prev) });
      continue;
    }
    if (!prev || !origin) return undefined;
    const end = s.kind === "close-path" ? origin : s.point;
    const polygon = s.kind === "bezier-curve-to" ? [prev, s.control1, s.control2, end]
      : s.kind === "quadratic-curve-to" ? [prev, s.control, end] : [prev, end];
    if (!append(polygon, 6, s.kind === "close-path")) return undefined;
    prev = end;
  }
  return result;
}
