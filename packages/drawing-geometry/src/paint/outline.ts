import type { DrawingGeometrySegment } from "../evaluation/types";
import type { DrawingPaintPoint } from "./types";

/** Straight pieces one curve is read as. */
const curveSteps = 12;
/** Corners an outline may have before a gradient stops following it. */
const maximumCorners = 256;

/**
 * Reads a path as the corners of one closed outline, curves as short straight pieces.
 *
 * @param segments - Path segments.
 * @returns Corners in order, or undefined for an open path, several outlines or too many corners.
 */
export function readDrawingOutline(segments: readonly DrawingGeometrySegment[]): readonly DrawingPaintPoint[] | undefined {
  if (segments[0]?.kind !== "move-to" || segments.at(-1)?.kind !== "close-path") return undefined;
  const points: DrawingPaintPoint[] = [segments[0].point];
  for (const segment of segments.slice(1, -1)) {
    if (segment.kind === "move-to" || segment.kind === "close-path") return undefined;
    if (!("control" in segment || "control1" in segment)) points.push(segment.point);
    else {
      const from = points.at(-1)!, to = segment.point;
      // A quadratic curve is the cubic one whose controls lie two thirds of the way to its own.
      const [first, second] = "control1" in segment ? [segment.control1, segment.control2]
        : [from, to].map(end => ({ x: end.x + (segment.control.x - end.x) * 2 / 3, y: end.y + (segment.control.y - end.y) * 2 / 3 })) as [DrawingPaintPoint, DrawingPaintPoint];
      for (let step = 1; step <= curveSteps; step += 1) {
        const t = step / curveSteps, s = 1 - t;
        const blend = (axis: "x" | "y") => s ** 3 * from[axis] + 3 * s * s * t * first[axis] + 3 * s * t * t * second[axis] + t ** 3 * to[axis];
        points.push({ x: blend("x"), y: blend("y") });
      }
    }
    if (points.length > maximumCorners) return undefined;
  }
  return points.length < 3 ? undefined : points;
}
