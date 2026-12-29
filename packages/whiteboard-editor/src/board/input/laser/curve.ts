import type { Point } from "../../model/types";
import type { LaserKnot, TracePoint } from "../types";

const passes = 3;
const smoothingRange = 80;
// The cutoff needs its preceding span, the tangent's preceding point and the filter's support.
export const laserNeighbors = passes + 2;

/** @param a - Start. @param b - End. @returns Distance in local CSS pixels. */
export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * @param samples - One press, including the neighbors behind the fading end.
 * @returns Locally averaged positions with both endpoints and all timestamps pinned.
 */
function stabilize(samples: readonly TracePoint[]): readonly TracePoint[] {
  let points = samples;
  for (let pass = 0; pass < passes; pass++) {
    const next = points.slice();
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i - 1]!, b = points[i]!, c = points[i + 1]!;
      // Unequal sample spacing must not pull the path along a straight line.
      const left = distance(a, b), right = distance(b, c);
      const t = left / (left + right || 1);
      const dx = a.x + (c.x - a.x) * t - b.x;
      const dy = a.y + (c.y - a.y) * t - b.y;
      // Ease off as the spacing grows. A hard displacement threshold makes a
      // sweep flatten unevenly when its speed changes in the middle of a turn.
      const scale = Math.max(0, 1 - left * right / (smoothingRange * smoothingRange));
      const dot = ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / (left * right || 1);
      const turn = Math.sqrt(Math.max(0, (1 + dot) / 2));
      const amount = 0.5 * scale * scale * Math.min(1, turn / 0.55);
      next[i] = { ...b, x: b.x + dx * amount, y: b.y + dy * amount };
    }
    points = next;
  }
  return points;
}

/** @param a - Start. @param b - End. @returns Unit direction or zero for a stationary point. */
function direction(a: Point, b: Point): Point {
  const span = distance(a, b) || 1;
  return { x: (b.x - a.x) / span, y: (b.y - a.y) / span };
}

/**
 * @param a - Expired start of the span.
 * @param b - First remaining knot.
 * @param cutoff - Interpolated time on the span.
 * @returns Position, derivative and handle scale of the surviving part of the cubic.
 */
function trim(a: LaserKnot, b: LaserKnot, cutoff: number): LaserKnot {
  const t = (cutoff - a.time) / (b.time - a.time), u = 1 - t;
  const da = a.outgoing, db = b.incoming, chord = direction(a, b);
  const span = distance(a, b), k = t * u * span, v = t * t * (3 - 2 * t);
  const tangent = {
    x: 6 * u * t * chord.x + u * (1 - 3 * t) * da.x + t * (3 * t - 2) * db.x,
    y: 6 * u * t * chord.y + u * (1 - 3 * t) * da.y + t * (3 * t - 2) * db.y
  };
  return {
    x: a.x + (b.x - a.x) * v + k * (u * da.x - t * db.x),
    y: a.y + (b.y - a.y) * v + k * (u * da.y - t * db.y),
    time: cutoff, stroke: b.stroke,
    incoming: tangent, outgoing: tangent, cusp: false, trimmedSpan: span * u
  };
}

/**
 * @param samples - Chronological raw samples of one press.
 * @param cutoff - Earliest visible timestamp on the pointer clock.
 * @returns Stabilized cubic knots, with a moving cut on the first visible span.
 */
export function laserCurve(samples: readonly TracePoint[], cutoff: number): LaserKnot[] {
  const points = stabilize(samples);
  const first = points.findIndex(p => p.time >= cutoff);
  if (first < 0) return [];
  // Resolve both tangents before clipping. Re-fitting the surviving points
  // would straighten the following bend as the oldest knot disappears.
  const start = first > 0 && points[first]!.time > cutoff ? first - 1 : first;
  const knots: LaserKnot[] = [];
  const p = points[start]!;
  let before = start ? direction(points[start - 1]!, p) : direction(p, points[1] ?? p);
  for (let i = start; i < points.length; i++) {
    const point = points[i]!;
    const after = points[i + 1] ? direction(point, points[i + 1]!) : before;
    const cusp = before.x * after.x + before.y * after.y < -0.8;
    const tangent = { x: (before.x + after.x) / 2, y: (before.y + after.y) / 2 };
    knots.push({ ...point, incoming: cusp ? before : tangent, outgoing: cusp ? after : tangent, cusp });
    before = after;
  }
  if (!start && knots.length > 2) {
    const a = knots[0]!, b = knots[1]!;
    a.outgoing = endDirection(a.outgoing, b.incoming);
  }
  if (knots.length > 1) {
    const tip = knots.at(-1)!;
    tip.incoming = endDirection(tip.incoming, knots.at(-2)!.outgoing);
  }
  if (start < first) knots[0] = trim(knots[0]!, knots[1]!, cutoff);
  return knots;
}

/**
 * @param chord - Direction of the initial or final span.
 * @param adjacent - Tangent at its interior end.
 * @returns Extrapolated tangent for a sweeping arc, falling back to the chord at a sharp turn.
 */
function endDirection(chord: Point, adjacent: Point): Point {
  const mix = Math.min(1, Math.max(0, (adjacent.x * chord.x + adjacent.y * chord.y - 0.66) * 4));
  return { x: chord.x + mix * (chord.x - adjacent.x), y: chord.y + mix * (chord.y - adjacent.y) };
}
