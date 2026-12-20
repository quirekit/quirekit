import type { DrawingWarpSampling } from "@quirekit/drawing-geometry";
import type { PptxWarpShape } from "./types.ts";

const intervals = 49;

/** @param value - Linear blend coordinate. @returns A weight in [0, 1]. */
function weight(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Estimate excess distance after the rightmost turn of a closed ellipse.
 * Starting the third quadrant halfway between knots makes the first step
 * particularly sensitive to low speed at the vertical tangent.
 * @param rx - Horizontal radius.
 * @param ry - Vertical radius.
 * @param length - Quarter length.
 * @returns Excess travel of the midpoint-speed estimate in local units.
 */
function turnAdvance(rx: number, ry: number, length: number): number {
  const arm = 4 * (Math.SQRT2 - 1) / 3;
  /** @param t - Parameter on a quarter cubic. @returns Speed along the curve. */
  function speed(t: number): number {
    const u = 1 - t, cross = 2 * (1 - arm) * t * u;
    return 3 * Math.hypot(rx * (cross + arm * t * t), ry * (cross + arm * u * u));
  }
  const step = length * 2 / intervals;
  const t = step / speed(1 / intervals);
  // Composite Simpson integration over the first partial step only.
  return t / 12 * (speed(0) + 4 * speed(t / 4) + 2 * speed(t / 2) + 4 * speed(3 * t / 4) + speed(t)) - step;
}

/**
 * Approximate the drift seen in exported slide contours. The fit is in
 * thousandths of the horizontal radius, with smooth transitions between
 * aspect ratios. No text, font size or absolute slide dimension is involved.
 * @param position - Distance in quadrants.
 * @param count - Number of quadrants in this path.
 * @param rx - Horizontal radius.
 * @param ry - Vertical radius.
 * @param length - Quarter length.
 * @returns Distance correction before inversion to the cubic parameter.
 */
function advance(position: number, count: number, rx: number, ry: number, length: number): number {
  const quarter = Math.floor(position), u = position - quarter, ratio = rx / ry;
  const strength = weight(ratio - 1) * weight((12 - ratio) / 2);
  const unit = strength * rx / 1000;
  if (quarter % 2) {
    // The speed decreases gradually on the way back to a vertical tangent.
    return unit * count / 4 * ((0.25 + 4.6 * u) * weight((0.93 - u) * 4.5) - weight((u - 0.78) * 6));
  }
  if (count === 2) {
    const lead = Math.max(0, ratio - 2) * (1.2 + 0.14 * Math.max(0, ratio - 2));
    const narrow = Math.max(0, 3.2 - 0.26 * ratio);
    const crest = lead + (narrow - lead) * weight((ratio - 5.25) / 0.25);
    return unit * (crest + Math.min(1.2, 2 * (1 - u)) - 1.6 * weight(2 - 14 * u));
  }
  if (quarter === 0) return unit * (Math.min(3, 0.8 * (ratio - 1) ** 2, 6 - 0.66 * ratio) - 2.4 * u + weight(3 * u));
  return strength * turnAdvance(rx, ry, length) + unit * (1.8 * weight(3 * u - 0.2) - 2.5 * weight(1.45 * u - 0.45));
}

/**
 * @param shape - Original slide geometry and any measured endpoint choices.
 * @returns A local sampling policy for eligible unadjusted slide ellipses.
 */
export function slideSampling(shape: PptxWarpShape): DrawingWarpSampling | undefined {
  if (!shape.source || Object.keys(shape.source.adjustments ?? {}).length) return undefined;
  // Inner rings follow two complete, equally sized ellipses. Keep both
  // endpoints unless measured. For outer rings and filled circles the
  // grid can amplify drift between the edges, so use arc length by default.
  const useArcLength = shape.kind === "ring" ? !shape.inside : shape.source.preset === "textCirclePour";
  if (!shape.omitLast && useArcLength) return undefined;
  return { intervals, offset: advance, ...(shape.omitLast && { omitLast: shape.omitLast }) };
}
