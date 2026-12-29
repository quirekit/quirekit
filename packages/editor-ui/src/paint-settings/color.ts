import type { DrawingGradientStop } from "@quirekit/drawing-geometry";

/** @param color - `#RRGGBB`. @returns Channels from 0 through 255. */
function channels(color: string): readonly [number, number, number] {
  return [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16)) as [number, number, number];
}

/** @param values - Channels from 0 through 255. @returns `#RRGGBB`. */
function hex(values: readonly number[]): string {
  return `#${values.map(value => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

/**
 * @param from - `#RRGGBB` color.
 * @param to - `#RRGGBB` color.
 * @param share - Share of the second color from zero through one.
 * @returns Mixed `#RRGGBB` color.
 */
export function mixPaintColors(from: string, to: string, share: number): string {
  const end = channels(to);
  return hex(channels(from).map((value, index) => value + (end[index]! - value) * share));
}

/**
 * @param stops - Stops by position.
 * @param position - Position from zero through one.
 * @returns Color and opacity a gradient has there.
 */
export function samplePaintStops(stops: readonly DrawingGradientStop[], position: number): Pick<DrawingGradientStop, "color" | "opacity"> {
  const next = stops.findIndex(stop => stop.position >= position);
  const end = stops[next === -1 ? stops.length - 1 : next]!, start = stops[Math.max(0, (next === -1 ? stops.length : next) - 1)]!;
  const span = end.position - start.position, share = span <= 0 ? 1 : (position - start.position) / span;
  return next <= 0 ? { color: end.color, opacity: end.opacity }
    : { color: mixPaintColors(start.color, end.color, share), opacity: start.opacity + (end.opacity - start.opacity) * share };
}
