import { whiteboardRecord } from "@quirekit/whiteboard";
import { FillRule, unionD } from "clipper2-ts";
import { pathIntersects } from "../curves";
import { contours, inkMask } from "../mask";
import type { Box, Item, Point } from "../types";
import { readContour } from "./contour";

/** @param points - Midpoint spline controls. @returns The same quadratic path as the painter, flattened below a screen pixel at maximum zoom. */
export function flatten(points: Point[]): Point[] {
  if (points.length < 3) return points;
  const result: Point[] = [points[0]!];
  pathIntersects(points, true, false, undefined, 0.015, (_, end) => {
    result.push(end);
    return false;
  });
  return result;
}

const stored = new WeakMap<Item, Point[] | null>();
const bounds = new WeakMap<Item, Box>();
const regions = new WeakMap<Item, Point[][]>();

/** @param item - Immutable element. @returns Unrotated controls if the current brush can replay them. */
function controls(item: Item): Point[] | undefined {
  if (item.type !== "freedraw" || !whiteboardRecord(item.customData) || !item.customData.quirekitContour) return;
  const cached = stored.get(item);
  if (cached !== undefined) return cached ?? undefined;
  const xy = readContour(item, Math.max(0.25, Number(item.strokeWidth ?? 2)));
  const points = xy?.map(([x, y]) => ({ x: x!, y: y! }));
  stored.set(item, points ?? null);
  return points;
}

/** @param item - Candidate stroke. @param box - Rotated bounds of the samples.
 * @returns A conservative extent for the control hull at any rotation, preserving the original pivot.
 */
export function inkBounds(item: Item, box: Box): Box {
  const points = controls(item);
  if (!points) return box;
  const cached = bounds.get(item);
  if (cached) return cached;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const angle = Number(item.angle ?? 0);
  const c = Math.cos(angle), s = Math.sin(angle);
  let w = box.width / 2, h = box.height / 2;
  for (const p of points) {
    w = Math.max(w, Math.abs((p.x - x) * c - (p.y - y) * s));
    h = Math.max(h, Math.abs((p.x - x) * s + (p.y - y) * c));
  }
  const result = { x: x - w, y: y - h, width: 2 * w, height: 2 * h };
  bounds.set(item, result);
  return result;
}

/** @param item - Immutable stroke. @returns Normalized local fill for picking, clipping and selection. */
export function visibleInk(item: Item): Point[][] | undefined {
  if (inkMask(item)) return contours(item);
  const points = controls(item);
  if (!points) return;
  const cached = regions.get(item);
  if (cached) return cached;
  // Close the midpoint spline exactly as in the painter. Normalize overlaps before using even-odd tests.
  const start = points[0]!;
  const rings = unionD([flatten([start, ...points, start])], [], FillRule.NonZero, 3);
  regions.set(item, rings);
  return rings;
}
