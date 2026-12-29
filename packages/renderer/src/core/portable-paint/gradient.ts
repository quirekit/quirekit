import type { QuireGradientPaint, QuireGradientStop } from "../display-list";
import type { QuirePoint, QuireRect } from "../geometry";
import type { QuirePaintColor, QuirePaintColorParser, QuirePaintPicture } from "./types";

/** Pixels per coordinate unit; gradients change slowly, so this keeps only their creases sharp. */
const sharpness = 2;
const mostPixels = 4_000_000;
const clear: QuirePaintColor = { red: 0, green: 0, blue: 0, alpha: 0 };

/** Color stop with its color parsed. */
export interface QuireParsedGradientStop extends QuirePaintColor {
  /** Position from zero through one. */
  readonly offset: number;
}

/**
 * Parses color stops, orders their positions and adds the ends that are missing.
 *
 * @param stops - Color stops.
 * @param parse - Color parser.
 * @returns Stops from zero through one, or undefined without stops or with an unsupported color.
 */
export function parseQuireGradientStops(stops: readonly QuireGradientStop[], parse: QuirePaintColorParser): readonly QuireParsedGradientStop[] | undefined {
  const parsed: QuireParsedGradientStop[] = [];
  for (const { offset, color } of stops) {
    const value = parse(color);
    if (value === undefined) return undefined;
    parsed.push({ ...value, offset: Math.max(parsed.at(-1)?.offset ?? 0, Math.min(1, Math.max(0, offset))) });
  }
  if (parsed.length === 0) return undefined;
  if (parsed[0]!.offset > 0) parsed.unshift({ ...parsed[0]!, offset: 0 });
  if (parsed.at(-1)!.offset < 1 || parsed.length === 1) parsed.push({ ...parsed.at(-1)!, offset: 1 });
  return parsed;
}

/**
 * Reads the color of a gradient at any point.
 *
 * @param gradient - Gradient.
 * @param parse - Color parser.
 * @returns Function from a point to its color, or undefined with an unsupported color.
 */
export function sampleQuireGradient(gradient: QuireGradientPaint, parse: QuirePaintColorParser): ((point: QuirePoint) => QuirePaintColor) | undefined {
  const stops = parseQuireGradientStops(gradient.stops, parse);
  if (stops === undefined) return undefined;
  if (gradient.kind === "radial") {
    const { center, radius } = gradient;
    return point => colorAt(stops, Math.hypot(point.x - center.x, point.y - center.y) / Math.max(radius, 0.001));
  }
  if (gradient.kind === "linear") return point => colorAt(stops, project(point, gradient.from, gradient.to));
  let recent = gradient.facets[0];
  return point => {
    // Neighboring points mostly lie in one piece.
    if (!recent || !contains(recent.points, point)) recent = gradient.facets.find(facet => contains(facet.points, point));
    return recent ? colorAt(stops, project(point, recent.from, recent.to)) : clear;
  };
}

/**
 * Paints a gradient as a picture.
 *
 * @param gradient - Gradient.
 * @param rect - Area to cover.
 * @param parse - Color parser.
 * @returns Picture, or undefined for an empty area or an unsupported color.
 */
export function drawQuireGradientPicture(gradient: QuireGradientPaint, rect: QuireRect, parse: QuirePaintColorParser): QuirePaintPicture | undefined {
  const sample = sampleQuireGradient(gradient, parse);
  if (sample === undefined || !(rect.width > 0 && rect.height > 0)) return undefined;
  const scale = Math.min(sharpness, Math.sqrt(mostPixels / (rect.width * rect.height)));
  const width = Math.max(1, Math.round(rect.width * scale)), height = Math.max(1, Math.round(rect.height * scale));
  const data = new Uint8Array(width * height * 4);
  for (let row = 0, index = 0; row < height; row += 1) for (let column = 0; column < width; column += 1, index += 4) {
    const color = sample({ x: rect.x + (column + 0.5) / width * rect.width, y: rect.y + (row + 0.5) / height * rect.height });
    data[index] = color.red;
    data[index + 1] = color.green;
    data[index + 2] = color.blue;
    data[index + 3] = Math.round(color.alpha * 255);
  }
  return { rect, width, height, data };
}

/** @param point - Point. @param from - Point with offset zero. @param to - Point with offset one. @returns Offset. */
function project(point: QuirePoint, from: QuirePoint, to: QuirePoint): number {
  const x = to.x - from.x, y = to.y - from.y, length = x * x + y * y;
  return length === 0 ? 0 : ((point.x - from.x) * x + (point.y - from.y) * y) / length;
}

/** @param stops - Stops from zero through one. @param offset - Offset. @returns Color between the nearest stops. */
function colorAt(stops: readonly QuireParsedGradientStop[], offset: number): QuirePaintColor {
  const found = stops.findIndex(stop => stop.offset >= offset), end = stops[found < 0 ? stops.length - 1 : found]!;
  const start = found > 0 ? stops[found - 1]! : end, span = end.offset - start.offset;
  const share = span > 0 ? (offset - start.offset) / span : 1;
  /** @param key - Channel. @returns Mixed channel. */
  const channel = (key: keyof QuirePaintColor): number => start[key] + (end[key] - start[key]) * share;
  return { red: channel("red"), green: channel("green"), blue: channel("blue"), alpha: channel("alpha") };
}

/** @param corners - Polygon, which may turn inward. @param point - Point. @returns Whether the point lies in it. */
function contains(corners: readonly QuirePoint[], point: QuirePoint): boolean {
  let inside = false;
  for (const [index, a] of corners.entries()) {
    const b = corners[(index + 1) % corners.length]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < a.x + (point.y - a.y) / (b.y - a.y) * (b.x - a.x)) inside = !inside;
  }
  return inside;
}
