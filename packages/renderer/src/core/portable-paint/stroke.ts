import type { QuirePathCommand, QuirePathSegment } from "../display-list";
import type { QuirePoint } from "../geometry";
import { dashQuirePolylines, flattenQuirePath } from "./polyline";
import type { QuirePolyline, QuireStrokeShape } from "./types";

const roundPieces = 16;

/**
 * Turns a stroke with several lines into strokes with one line each. Dashes are cut before the lines are moved apart,
 * so that all lines break at the same places.
 *
 * @param command - Path command.
 * @returns The path without the compound stroke, if it still paints, then one stroke per line.
 */
export function splitQuireCompoundStroke(command: QuirePathCommand): readonly QuirePathCommand[] {
  const { strokeCompound: compound, ...single } = command;
  const { strokeStyle } = command;
  if (strokeStyle === undefined || !compound?.length) return [command];
  const { strokeStyle: _color, lineDash, lineWidth: _width, shadow: _shadow, fillStyle, fillGradient: _gradient, fillPattern: _pattern, fillRule: _rule, ...rest } = single;
  const { strokeStyle: _style, lineDash: _dash, ...fill } = single;
  const lines = dashQuirePolylines(flattenQuirePath(command.segments), lineDash);
  const strokes = compound.map(({ offset, width }, index): QuirePathCommand => ({ ...rest, id: `${command.id}:line-${index}`, strokeStyle, lineWidth: width,
    segments: lines.flatMap(line => toSegments(offsetPolyline(line, offset, command.miterLimit))) }));
  return fillStyle === undefined ? strokes : [fill, ...strokes];
}

/**
 * Outlines the area a stroke covers.
 *
 * @param line - Center line.
 * @param shape - Stroke shape.
 * @returns Polygons turning the same way, so nonzero winding joins them.
 */
export function outlineQuireStroke(line: QuirePolyline, shape: QuireStrokeShape): readonly (readonly QuirePoint[])[] {
  const { points, closed } = line, half = shape.width / 2, polygons: QuirePoint[][] = [];
  const count = closed ? points.length : points.length - 1;
  for (let index = 0; index < count; index += 1) {
    let from = points[index]!, to = points[(index + 1) % points.length]!;
    const along = direction(from, to), side = { x: -along.y * half, y: along.x * half };
    if (shape.cap === "square" && !closed) {
      if (index === 0) from = { x: from.x - along.x * half, y: from.y - along.y * half };
      if (index === count - 1) to = { x: to.x + along.x * half, y: to.y + along.y * half };
    }
    polygons.push([add(from, side, -1), add(to, side, -1), add(to, side, 1), add(from, side, 1)]);
    if (!closed && index === count - 1) continue;
    const next = direction(to, points[(index + 2) % points.length]!), turn = along.x * next.y - along.y * next.x;
    if (Math.abs(turn) < 1e-6 && along.x * next.x + along.y * next.y > 0) continue;
    if (shape.join === "round") {
      polygons.push(circle(to, half));
      continue;
    }
    // The wedge opens on the outside of the turn.
    const outside = turn > 0 ? -1 : 1, start = add(to, side, outside), end = add(to, { x: -next.y * half, y: next.x * half }, outside);
    const tip = (shape.join ?? "miter") === "miter" ? miter(to, along, next, outside * half, shape.miterLimit) : undefined;
    const wedge = [to, start, ...(tip ? [tip] : []), end];
    polygons.push(outside < 0 ? wedge : wedge.reverse());
  }
  if (shape.cap === "round" && !closed) polygons.push(circle(points[0]!, half), circle(points.at(-1)!, half));
  return polygons;
}

/**
 * Moves a line sideways.
 *
 * @param line - Center line.
 * @param distance - Distance to the right of the drawing direction on a canvas whose y axis points down; negative for the other side.
 * @param limit - Longest miter as a ratio of the width.
 * @returns Moved line.
 */
function offsetPolyline(line: QuirePolyline, distance: number, limit?: number): QuirePolyline {
  const { points, closed } = line, last = points.length - 1;
  return { closed, points: points.flatMap((point, index) => {
    const before = index > 0 || closed ? direction(points[index > 0 ? index - 1 : last]!, point) : undefined;
    const after = index < last || closed ? direction(point, points[index < last ? index + 1 : 0]!) : undefined;
    const one = before ?? after!, two = after ?? before!;
    const tip = miter(point, one, two, distance, limit);
    return tip ? [tip] : [one, two].map(along => ({ x: point.x - along.y * distance, y: point.y + along.x * distance }));
  }) };
}

/**
 * Finds where the edges of two joined segments cross.
 *
 * @param point - Corner on the center line.
 * @param before - Direction into the corner.
 * @param after - Direction out of the corner.
 * @param distance - Signed distance of the edges.
 * @param limit - Longest miter as a ratio of the width.
 * @returns Crossing, or undefined beyond the limit.
 */
function miter(point: QuirePoint, before: QuirePoint, after: QuirePoint, distance: number, limit = 10): QuirePoint | undefined {
  const x = -before.y - after.y, y = before.x + after.x, length = (x * x + y * y) / 2;
  // Half the squared length is one plus the cosine of the turn; the miter ratio is the root of two over it.
  return length > 0 && 2 / length <= limit * limit ? { x: point.x + x * distance / length, y: point.y + y * distance / length } : undefined;
}

/** @param line - Straight lines. @returns Path segments. */
function toSegments({ points, closed }: QuirePolyline): QuirePathSegment[] {
  return [...points.map((point, index): QuirePathSegment => ({ kind: index === 0 ? "move-to" : "line-to", point })),
    ...(closed ? [{ kind: "close-path" } as const] : [])];
}

/** @param center - Center. @param radius - Radius. @returns Polygon close to the circle. */
function circle(center: QuirePoint, radius: number): QuirePoint[] {
  return Array.from({ length: roundPieces }, (_, index) => {
    const angle = index / roundPieces * Math.PI * 2;
    return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius };
  });
}

/** @param from - Start. @param to - End. @returns Unit vector between them. */
function direction(from: QuirePoint, to: QuirePoint): QuirePoint {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}

/** @param point - Point. @param vector - Shift. @param factor - Share of the shift. @returns Shifted point. */
function add(point: QuirePoint, vector: QuirePoint, factor: number): QuirePoint {
  return { x: point.x + vector.x * factor, y: point.y + vector.y * factor };
}
