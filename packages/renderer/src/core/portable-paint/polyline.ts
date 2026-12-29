import type { QuirePathSegment } from "../display-list";
import type { QuirePoint } from "../geometry";
import type { QuireGlyphOutline, QuireGlyphOutlinePlacement, QuirePolyline } from "./types";

/** Farthest a straight piece may stray from its curve, in coordinate units. */
const flatness = 0.05;
const mostPieces = 64;

/**
 * Replaces curves with short straight lines.
 *
 * @param segments - Path segments.
 * @returns One line per subpath with at least two points.
 */
export function flattenQuirePath(segments: readonly QuirePathSegment[]): QuirePolyline[] {
  const lines: QuirePolyline[] = [];
  let points: QuirePoint[] = [];
  /** @param closed - Whether the subpath closes. */
  const finish = (closed: boolean): void => {
    const last = points.at(-1);
    if (closed && points.length > 1 && same(points[0]!, last!)) points.pop();
    if (points.length > 1) lines.push({ points, closed });
  };
  /** @param point - Point to append unless it repeats the last one. */
  const add = (point: QuirePoint): void => {
    if (points.length === 0 || !same(points.at(-1)!, point)) points.push(point);
  };
  for (const segment of segments) {
    if (segment.kind === "close-path") {
      const start = points[0];
      finish(true);
      points = start ? [start] : [];
    } else if (segment.kind === "move-to") {
      finish(false);
      points = [segment.point];
    } else if (segment.kind === "line-to" || points.length === 0) {
      add(segment.point);
    } else {
      const from = points.at(-1)!, to = segment.point;
      const [first, second] = segment.kind === "bezier-curve-to" ? [segment.control1, segment.control2]
        : [mix(from, segment.control, 2 / 3), mix(to, segment.control, 2 / 3)];
      const bend = Math.max(Math.hypot(from.x - 2 * first.x + second.x, from.y - 2 * first.y + second.y),
        Math.hypot(first.x - 2 * second.x + to.x, first.y - 2 * second.y + to.y));
      const pieces = Math.min(mostPieces, Math.max(1, Math.ceil(Math.sqrt(0.75 * bend / flatness))));
      for (let piece = 1; piece < pieces; piece += 1) {
        const t = piece / pieces, a = mix(from, first, t), b = mix(first, second, t), c = mix(second, to, t);
        add(mix(mix(a, b, t), mix(b, c, t), t));
      }
      add(to);
    }
  }
  finish(false);
  return lines;
}

/**
 * Cuts lines into the pieces a dash pattern paints.
 *
 * @param lines - Lines to cut.
 * @param dash - Alternating dash and gap lengths.
 * @returns Open pieces, or the lines themselves without a usable pattern.
 */
export function dashQuirePolylines(lines: readonly QuirePolyline[], dash: readonly number[] | undefined): readonly QuirePolyline[] {
  if (!dash?.length || !(dash.reduce((sum, length) => sum + length, 0) > 0) || dash.some(length => length < 0)) return lines;
  const pattern = dash.length % 2 === 0 ? dash : [...dash, ...dash];
  return lines.flatMap(({ points, closed }) => {
    const pieces: QuirePolyline[] = [], path = closed ? [...points, points[0]!] : points;
    let index = 0, left = pattern[0]!, piece: QuirePoint[] = [path[0]!];
    for (let next = 1; next < path.length; next += 1) {
      let from = path[next - 1]!;
      const to = path[next]!;
      let length = Math.hypot(to.x - from.x, to.y - from.y);
      while (length > left) {
        from = mix(from, to, left / length);
        length -= left;
        if (index % 2 === 0) pieces.push({ points: [...piece, from], closed: false });
        index = (index + 1) % pattern.length;
        left = pattern[index]!;
        piece = [from];
      }
      left -= length;
      piece.push(to);
    }
    if (index % 2 === 0 && piece.length > 1) pieces.push({ points: piece, closed: false });
    return pieces;
  });
}

/**
 * Places a glyph outline on the canvas.
 *
 * @param outline - Outline in font units.
 * @param placement - Position and size.
 * @returns Path segments in canvas coordinate space.
 */
export function placeQuireGlyphOutline(outline: QuireGlyphOutline, placement: QuireGlyphOutlinePlacement): QuirePathSegment[] {
  const { origin, scaleX, scaleY, slant = 0 } = placement;
  return outline.commands.flatMap(({ command, args }): QuirePathSegment[] => {
    /** @param index - Coordinate pair. @returns Point on the canvas. */
    const at = (index: number): QuirePoint => {
      const x = args[index * 2]!, y = args[index * 2 + 1]!;
      return { x: origin.x + (x + y * slant) * scaleX, y: origin.y - y * scaleY };
    };
    if (command === "moveTo") return [{ kind: "move-to", point: at(0) }];
    if (command === "lineTo") return [{ kind: "line-to", point: at(0) }];
    if (command === "quadraticCurveTo") return [{ kind: "quadratic-curve-to", control: at(0), point: at(1) }];
    if (command === "bezierCurveTo") return [{ kind: "bezier-curve-to", control1: at(0), control2: at(1), point: at(2) }];
    return command === "closePath" ? [{ kind: "close-path" }] : [];
  });
}

/** @param a - Start. @param b - End. @param t - Share of the end. @returns Point between them. */
function mix(a: QuirePoint, b: QuirePoint, t: number): QuirePoint {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** @param a - Point. @param b - Point. @returns Whether both are one place. */
function same(a: QuirePoint, b: QuirePoint): boolean {
  return Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
}
