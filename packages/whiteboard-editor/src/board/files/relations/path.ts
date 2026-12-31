import type { Point } from "../../model/types";

/** Start, two controls and end of a cubic path. */
export type RelationPath = readonly [Point, Point, Point, Point];

/** @param points - Cubic path. @param t - Position from 0 to 1. @returns The point at that position. */
export function pathPoint(points: RelationPath, t: number): Point {
  const [a, b, c, d] = points, u = 1 - t;
  const [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
  return { x: p * a.x + q * b.x + r * c.x + s * d.x, y: p * a.y + q * b.y + r * c.y + s * d.y };
}
