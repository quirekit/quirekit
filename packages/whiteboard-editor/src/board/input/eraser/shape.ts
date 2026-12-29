import type { InkRenderers } from "@quirekit/whiteboard-core";
import { Clipper, EndType, FillRule, inflatePathsD, JoinType, unionD } from "clipper2-ts";
import { brushOf } from "../../model/brush";
import { pathIntersects } from "../../model/curves";
import { path } from "../../model/geometry";
import { contours, inkMask } from "../../model/mask";
import type { Item, Point } from "../../model/types";
import { nibPolygon } from "../../render/ink";

/** @param samples - Center path including the final release. @param radius - Scene radius.
 * @param square - Marker nib with flat ends. @returns Union of the swept disks including overlaps.
 */
export function sweep(samples: Point[], radius: number, square = false): Point[][] {
  if (!samples.length || radius <= 0) return [];
  return inflatePathsD(
    [samples],
    radius,
    JoinType.Round,
    square ? EndType.Square : EndType.Round,
    2,
    3,
    Math.min(radius / 64, 0.015)
  );
}

/** @param points - Midpoint spline controls. @returns The same quadratic path as the painter, flattened below a screen pixel at maximum zoom. */
function flatten(points: Point[]): Point[] {
  if (points.length < 3) return points;
  const result: Point[] = [points[0]!];
  pathIntersects(points, true, false, undefined, 0.015, (_, end) => {
    result.push(end);
    return false;
  });
  return result;
}

const shapes = new WeakMap<Item, { inks: InkRenderers | undefined; paths: Point[][] }>();

/** @param item - Unrotated freehand element. @returns Solid coverage, or the carrier of the bristles in a textured brush.
 * @param inks - Optional brush renderers for this surface.
 */
export function inkShape(item: Item, inks?: InkRenderers): Point[][] {
  if (inkMask(item)) return contours(item);
  const cached = shapes.get(item);
  if (cached && cached.inks === inks) return cached.paths;
  const points = path(item);
  if (!points.length) return [];
  const width = Math.max(0.25, Number(item.strokeWidth ?? 2));
  const brush = brushOf(item);
  let result: Point[][];
  if (brush === "brush" || brush === "fountain" || brush === "inkWash") {
    const controls = nibPolygon(item, points, width, inks).map(([x, y]) => ({ x: x!, y: y! }));
    if (!controls.length) return [];
    const start = controls[0]!;
    result = unionD([flatten([start, ...controls, start])], [], FillRule.NonZero, 3);
  } else if (brush === "pen" || brush === "marker" || brush === "highlighter") {
    result = sweep(flatten(points), width / 2, brush !== "pen");
  } else {
    // Include tilted bristles and satellite grains without treating each speck as its own object.
    const radius = brush === "spray" ? 1.18 : brush === "calligraphy" || brush === "watercolor" ? 0.74 : 1.06;
    result = sweep(points, width * radius + 0.02);
  }
  shapes.set(item, { inks, paths: result });
  return result;
}

/** @param paths - Closed contours. @returns Unsigned ink area excluding holes. */
export function inkArea(paths: Point[][]): number {
  return Math.abs(Clipper.areaPathsD(paths));
}
