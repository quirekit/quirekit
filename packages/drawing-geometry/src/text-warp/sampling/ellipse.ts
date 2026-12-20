import type { DrawingGeometryPoint } from "../../evaluation/types";
import type { DrawingWarpPath, DrawingWarpSampling } from "../types";

/** Control arm of a quarter-circle cubic in radius units. */
const arm = 4 * (Math.SQRT2 - 1) / 3;
const divisions = 128;

/** @param t - Cubic parameter from the vertical tangent. @returns Horizontal travel in radius units. */
function reach(t: number): number {
  return t * t * (3 * (1 - t) * (1 - arm) + t);
}

/**
 * A single quadrant supplies all four arc-length inversions by symmetry.
 * @param rx - Horizontal radius.
 * @param ry - Vertical radius.
 * @returns Monotone distance table and quarter length in local units.
 */
function quadrant(rx: number, ry: number) {
  const lengths = [0];
  for (let i = 1; i <= divisions; i++) {
    const a = (i - 1) / divisions, b = i / divisions;
    const step = Math.hypot(rx * (reach(b) - reach(a)), ry * (reach(1 - a) - reach(1 - b)));
    lengths.push(lengths[i - 1]! + step);
  }
  const length = lengths[divisions]!;
  /** @param distance - Local distance from the vertical tangent. @returns Cubic parameter. */
  function parameter(distance: number): number {
    if (distance <= 0) return 0;
    if (distance >= length) return 1;
    let lo = 0, hi = divisions;
    while (hi - lo > 1) {
      const mid = (hi + lo) >>> 1;
      if (lengths[mid]! < distance) lo = mid;
      else hi = mid;
    }
    return (lo + (distance - lengths[lo]!) / (lengths[hi]! - lengths[lo]!)) / divisions;
  }
  return { length, parameter };
}

/**
 * Only axis-aligned sweeps from the left edge share this parameterization.
 * Near-complete turns can stop one DrawingML angle unit before closure.
 * @param path - Measured, untransformed preset path.
 * @param index - Zero-based path in the DrawingML definition.
 * @param sampling - Host's parameter grid and optional distance correction.
 * @returns Interpolator on the original cubic segments, or the unchanged ordinary path.
 */
export function sampleEllipse(path: DrawingWarpPath, index: number, sampling: DrawingWarpSampling): DrawingWarpPath {
  const { intervals } = sampling, { segments } = path;
  const count = segments.length - 1, start = segments[0], first = segments[1];
  if (!Number.isInteger(intervals) || intervals < 4 || intervals > 256 || (count !== 2 && count !== 4)
    || start?.kind !== "move-to" || first?.kind !== "bezier-curve-to") return path;
  const rx = first.point.x - start.point.x, dy = first.point.y - start.point.y, ry = Math.abs(dy);
  if (!(rx >= ry && ry > 0 && rx / ry <= 12)) return path;

  // A wave or an adjusted arch may also be made of two cubics. Check
  // the end points and both control arms before using quadrant symmetry.
  const xs = [-1, 0, 1, 0, -1], ys = [0, 1, 0, -1, 0];
  const cx = start.point.x + rx, cy = start.point.y;
  /** @param p - Control or end point. @param x - Unit x. @param y - Unit y. @returns Whether the ellipse agrees. */
  function matches(p: DrawingGeometryPoint, x: number, y: number): boolean {
    return Math.abs((p.x - cx) / rx - x) < 0.00001 && Math.abs((p.y - cy) / dy - y) < 0.00001;
  }
  const curves: Array<[DrawingGeometryPoint, DrawingGeometryPoint, DrawingGeometryPoint, DrawingGeometryPoint]> = [];
  for (let i = 0; i < count; i++) {
    const s = segments[i + 1], x = xs[i]!, y = ys[i]!, u = xs[i + 1]!, v = ys[i + 1]!;
    if (s?.kind !== "bezier-curve-to" || !matches(s.point, u, v)
      || !matches(s.control1, x + arm * y, y - arm * x) || !matches(s.control2, u - arm * v, v + arm * u)) return path;
    curves.push([i ? curves[i - 1]![3] : start.point, s.control1, s.control2, s.point]);
  }
  // Index the parameters, not sampled positions. A glyph between two
  // knots still lies on the original cubic, even across a quadrant seam.
  const quarter = quadrant(rx, ry), length = quarter.length * count;
  const knots = [0];
  for (let i = 1; i < intervals; i++) {
    const pos = i * count / intervals, q = Math.floor(pos), u = pos - q;
    const offset = sampling.offset?.(pos, count, rx, ry, quarter.length) ?? 0;
    const distance = u * quarter.length + offset;
    if (!Number.isFinite(distance) || distance < 0 || distance > quarter.length) return path;
    const t = q % 2 ? 1 - quarter.parameter(quarter.length - distance) : quarter.parameter(distance);
    if (q + t <= knots[i - 1]!) return path;
    knots.push(q + t);
  }
  knots.push(count);
  const steps = sampling.omitLast?.includes(index) ? intervals - 1 : intervals;
  return {
    segments, length,
    at(fraction) {
      const f = Math.max(0, Math.min(1, fraction)) * steps;
      const i = Math.min(intervals - 1, Math.floor(f));
      const position = knots[i]! + (f - i) * (knots[i + 1]! - knots[i]!);
      const q = Math.min(count - 1, Math.floor(position)), t = position - q, s = 1 - t;
      const [a, b, c, d] = curves[q]!;
      return {
        x: s ** 3 * a.x + 3 * s * s * t * b.x + 3 * s * t * t * c.x + t ** 3 * d.x,
        y: s ** 3 * a.y + 3 * s * s * t * b.y + 3 * s * t * t * c.y + t ** 3 * d.y
      };
    }
  };
}
