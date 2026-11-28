import type { DrawingGeometryPoint, DrawingGeometrySegment } from "@quirekit/drawing-geometry";

/**
 * Finds points bounding the painted curve, rather than its control polygon.
 * @param segments - Numeric path-local commands.
 * @returns Endpoints and curve extrema; callers project them into their preview frame.
 */
export function readDrawingPreviewBoundsPoints(segments: readonly DrawingGeometrySegment[]): DrawingGeometryPoint[] {
  const points: DrawingGeometryPoint[] = [];
  let current = { x: 0, y: 0 }, start = current;
  for (const segment of segments) {
    if (segment.kind === "close-path") { current = start; continue; }
    if (segment.kind === "move-to") start = segment.point;
    if (segment.kind === "bezier-curve-to" || segment.kind === "quadratic-curve-to") {
      const controls = segment.kind === "bezier-curve-to"
        ? [current, segment.control1, segment.control2, segment.point]
        : [current, segment.control, segment.point];
      // Both coordinate derivatives contribute extrema to the same curve bounds.
      const roots = new Set(["x", "y"].flatMap(axis => extrema(controls.map(point => point[axis as "x" | "y"]))));
      for (const t of roots) points.push({
        x: evaluate(controls.map(point => point.x), t),
        y: evaluate(controls.map(point => point.y), t)
      });
    }
    points.push(segment.point);
    current = segment.point;
  }
  return points;
}

/** @param values - Quadratic or cubic control ordinates. @returns Interior derivative roots. */
function extrema(values: readonly number[]): number[] {
  const [p0, p1, p2, p3] = values as [number, number, number, number?];
  if (p3 === undefined) {
    const denominator = p0 - 2 * p1 + p2;
    return denominator === 0 ? [] : [ (p0 - p1) / denominator ].filter(t => t > 0 && t < 1);
  }
  const a = -p0 + 3 * p1 - 3 * p2 + p3, b = 2 * (p0 - 2 * p1 + p2), c = p1 - p0;
  if (Math.abs(a) < 1e-10) return Math.abs(b) < 1e-10 ? [] : [-c / b].filter(t => t > 0 && t < 1);
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return [];
  const root = Math.sqrt(discriminant);
  return [(-b + root) / (2 * a), (-b - root) / (2 * a)].filter(t => t > 0 && t < 1);
}

/** @param values - Ordered control ordinates. @param t - Curve parameter. @returns Bézier ordinate. */
function evaluate(values: readonly number[], t: number): number {
  const current = [...values];
  for (let remaining = current.length - 1; remaining > 0; remaining--) {
    for (let index = 0; index < remaining; index++) current[index] = current[index]! * (1 - t) + current[index + 1]! * t;
  }
  return current[0]!;
}
