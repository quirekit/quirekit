import type { DrawingGeometryPoint as Point } from "./evaluation/types";

/** @param a - First point. @param b - Second point. @returns Their midpoint in the input coordinate space. */
export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * @param a - Start.
 * @param b - Quadratic control.
 * @param c - End.
 * @returns Left control, shared endpoint and right control at parameter 1/2, in traversal order.
 */
export function bisectQuadratic(a: Point, b: Point, c: Point): [Point, Point, Point] {
  const ab = midpoint(a, b),
    bc = midpoint(b, c);
  return [ab, midpoint(ab, bc), bc];
}

/**
 * @param a - Start.
 * @param b - Quadratic control.
 * @param c - End.
 * @param t - Curve parameter, independent of arc length.
 * @returns Point on the quadratic.
 */
export function quadraticPoint(a: Point, b: Point, c: Point, t: number): Point {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y };
}

/**
 * @param a - Start.
 * @param b - Start control.
 * @param c - End control.
 * @param d - End.
 * @param t - Curve parameter, independent of arc length.
 * @returns Point on the cubic.
 */
export function cubicPoint(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  const s = 1 - t;
  const p = s * s * s,
    q = 3 * s * s * t,
    r = 3 * s * t * t,
    u = t * t * t;
  return { x: p * a.x + q * b.x + r * c.x + u * d.x, y: p * a.y + q * b.y + r * c.y + u * d.y };
}
