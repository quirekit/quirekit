import { bisectQuadratic, midpoint } from "@quirekit/drawing-geometry/bezier";
import { whiteboardRecord } from "@quirekit/whiteboard";
import type { Box, Item, Point } from "./types";

/** @param item - Source path. @returns Whether the author explicitly bent the midpoint of a straight connector. */
export function isQuadratic(item: Item): boolean {
  return (
    (item.type === "line" || item.type === "arrow") &&
    Array.isArray(item.points) &&
    item.points.length === 3 &&
    !!item.roundness &&
    whiteboardRecord(item.customData) &&
    item.customData.quirekitCurve === "quadratic"
  );
}

/** @param p - Local query. @param from - Tail. @param to - Tip. @param radius - Stroke plus pointer tolerance. @returns Whether the capsule is hit. */
function segment(p: Point, from: Point, to: Point, radius: number): boolean {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const t = Math.min(1, Math.max(0, ((p.x - from.x) * dx + (p.y - from.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - from.x - t * dx, p.y - from.y - t * dy) <= radius;
}

/**
 * @param points - Path in the same space as the query.
 * @param smooth - Native midpoint interpolation.
 * @param exact - Explicit single quadratic.
 * @param box - Bounds of the pick disk or padded marquee, omitted to visit the complete stroke.
 * @param tolerance - Allowed deviation from a chord in scene units.
 * @param accept - Final segment test for this query shape.
 * @returns Whether any painted segment meets the query.
 */
export function pathIntersects(
  points: readonly Point[],
  smooth: boolean,
  exact: boolean,
  box: Box | undefined,
  tolerance: number,
  accept: (from: Point, to: Point) => boolean
): boolean {
  /** @param a - Start. @param b - Control. @param c - End. @param depth - Remaining subdivisions. @returns Whether either half intersects. */
  function bend(a: Point, b: Point, c: Point, depth: number): boolean {
    // Reject remote control hulls before splitting. The greatest deviation from the chord occurs at t=1/2.
    if (box && (
      Math.max(a.x, b.x, c.x) < box.x ||
      Math.min(a.x, b.x, c.x) > box.x + box.width ||
      Math.max(a.y, b.y, c.y) < box.y ||
      Math.min(a.y, b.y, c.y) > box.y + box.height
    ))
      return false;
    if (!depth || Math.hypot(a.x + c.x - 2 * b.x, a.y + c.y - 2 * b.y) <= 4 * tolerance) return accept(a, c);
    const [left, middle, right] = bisectQuadratic(a, b, c);
    return bend(a, left, middle, depth - 1) || bend(middle, right, c, depth - 1);
  }
  let from = points[0];
  if (!from) return false;
  if (points.length === 1) return accept(from, from);
  for (let i = 1; i < points.length; i++) {
    const control = points[i]!,
      to = segmentEnd(points, i, smooth, exact);
    if (to === control ? accept(from, to) : bend(from, control, to, 9)) return true;
    if (exact && smooth && points.length === 3) break;
    from = to;
  }
  return false;
}

/**
 * @param points - World-space path.
 * @param index - Next control or vertex.
 * @param smooth - Midpoint interpolation for strokes and rounded lines.
 * @param exact - Use the native single quadratic. Imported paths retain midpoint interpolation.
 * @returns End of this segment. Returning its own control denotes a straight edge.
 */
export function segmentEnd(points: readonly Point[], index: number, smooth: boolean, exact: boolean): Point {
  const control = points[index]!,
    next = points[index + 1];
  if (!smooth || !next) return control;
  // A single quadratic must pass through its editable midpoint and terminate at the actual tip.
  return exact && points.length === 3 ? next : midpoint(control, next);
}

/** @param points - Native path knots. @param p - Unrotated point. @param radius - Scene tolerance. @param smooth - Renderer midpoint interpolation. @param exact - Use a single quadratic. @returns Hit on the visible path. */
export function pathHit(points: readonly Point[], p: Point, radius: number, smooth: boolean, exact = false): boolean {
  const box = { x: p.x - radius, y: p.y - radius, width: 2 * radius, height: 2 * radius };
  return pathIntersects(points, smooth, exact, box, radius / 8, (a, b) => segment(p, a, b, radius));
}
