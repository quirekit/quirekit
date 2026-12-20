import type { DrawingGeometryPoint as Point, DrawingGeometrySegment } from "../evaluation/types";
import type { DrawingWarpPath } from "./types";

/** @param a - Start. @param b - End. @returns Halfway point. */
function mid(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** @param a - Start. @param b - End. @returns Segment length. */
function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Splits a cubic where the controls diverge from the chord. Testing the controls, not
 * just the midpoint, catches S-shaped waves whose midpoint lies exactly on the chord.
 * @param a - Start point.
 * @param b - First control.
 * @param c - Second control.
 * @param d - End point.
 * @param tolerance - Local error budget.
 * @param points - Ordered output including the starting point.
 * @param depth - Remaining subdivision budget.
 */
function flatten(a: Point, b: Point, c: Point, d: Point, tolerance: number, points: Point[], depth: number): void {
  const length = distance(a, d);
  /** @param p - Control point. @returns Scaled perpendicular distance. */
  const offset = (p: Point) => Math.abs((p.x - a.x) * (d.y - a.y) - (p.y - a.y) * (d.x - a.x));
  if (depth === 0 || (Math.max(offset(b), offset(c)) <= tolerance * length
    && distance(a, b) + distance(b, c) + distance(c, d) - length <= tolerance)) {
    points.push(d);
    return;
  }
  const ab = mid(a, b), bc = mid(b, c), cd = mid(c, d);
  const left = mid(ab, bc), right = mid(bc, cd), center = mid(left, right);
  flatten(a, ab, left, center, tolerance, points, depth - 1);
  flatten(center, right, cd, d, tolerance, points, depth - 1);
}

/**
 * @param p - Endpoint.
 * @param q - Quadratic control.
 * @returns Equivalent cubic control.
 */
function elevate(p: Point, q: Point): Point {
  return { x: (p.x + 2 * q.x) / 3, y: (p.y + 2 * q.y) / 3 };
}

/**
 * Measures each boundary once, including vertical and reversing portions.
 * @param segments - One open path from a preset.
 * @param tolerance - Maximum flatness in drawing units.
 * @returns Distance sampler, including a constant position for collapsed inner paths.
 */
export function measureWarpPath(segments: readonly DrawingGeometrySegment[], tolerance: number): DrawingWarpPath {
  const samples: Point[] = [];
  for (const segment of segments) {
    const start = samples.at(-1)!;
    if (segment.kind === "quadratic-curve-to") {
      flatten(start, elevate(start, segment.control), elevate(segment.point, segment.control), segment.point, tolerance, samples, 12);
    } else if (segment.kind === "bezier-curve-to") {
      flatten(start, segment.control1, segment.control2, segment.point, tolerance, samples, 12);
    } else if (segment.kind !== "close-path") samples.push(segment.point);
  }
  const offsets = [0];
  for (let i = 1; i < samples.length; i++) offsets.push(offsets[i - 1]! + distance(samples[i - 1]!, samples[i]!));
  const length = offsets.at(-1)!;
  return {
    segments, length,
    at(fraction) {
      const target = fraction * length;
      if (!(target > 0)) return samples[0]!;
      if (target >= length) return samples.at(-1)!;
      let lo = 0, hi = offsets.length - 1;
      while (hi > lo + 1) {
        const pivot = (lo + hi) >>> 1;
        if (offsets[pivot]! < target) lo = pivot;
        else hi = pivot;
      }
      const ratio = (target - offsets[lo]!) / (offsets[hi]! - offsets[lo]!);
      const a = samples[lo]!, b = samples[hi]!;
      return { x: a.x + ratio * (b.x - a.x), y: a.y + ratio * (b.y - a.y) };
    }
  };
}
