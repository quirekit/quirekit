import type { DrawingGradient, DrawingGradientFocus, DrawingGradientStop } from "@quirekit/drawing-geometry";
import { mixPaintColors, samplePaintStops } from "./color";
import { paintMessage, paintName } from "./copy";
import { paintGradientImage } from "./image";
import type { PaintChoice, PaintGradientType, PaintLocale } from "./types";

/** A gradient keeps at least this many stops. */
export const minimumPaintStops = 2;
/** Focus in the middle. */
const middle: DrawingGradientFocus = { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 };
/** Size of the picture of a preset. */
const presetSize = [32, 24] as const;

/** @param color - `#RRGGBB` color. @returns Gradient from a light tint of it down to the color itself. */
export function createPaintGradient(color: string): DrawingGradient {
  return { type: "linear", angle: 90, scaled: false, rotateWithShape: true, focus: middle,
    stops: [{ position: 0, color: mixPaintColors(color, "#FFFFFF", 0.72), opacity: 1 }, { position: 1, color, opacity: 1 }] };
}

/**
 * Makes one gradient from each theme color.
 *
 * @param locale - Language of the names.
 * @param theme - `#RRGGBB` accent colors.
 * @returns Presets with their pictures.
 */
export function createPaintGradientPresets(locale: PaintLocale, theme: readonly string[]): readonly PaintChoice<DrawingGradient["stops"]>[] {
  return theme.map((color, index) => {
    const gradient = createPaintGradient(color);
    return { value: String(index), label: `${paintMessage(locale, "preset")} ${index + 1}`, result: gradient.stops, image: paintGradientImage(gradient, ...presetSize) };
  });
}

/**
 * @param presets - Presets offered.
 * @param gradient - Current gradient.
 * @returns Key of the preset with the same colors, whatever its type and direction, or null.
 */
export function matchPaintGradientPreset(presets: readonly PaintChoice<DrawingGradient["stops"]>[], gradient: DrawingGradient): string | null {
  const key = (stops: readonly DrawingGradientStop[]) => JSON.stringify(stops.map(stop => [stop.position, stop.color.toUpperCase(), stop.opacity]));
  return presets.find(preset => key(preset.result) === key(gradient.stops))?.value ?? null;
}

/** Where radial and rectangular gradients can start: left and top share, then the names. */
const starts = [
  [0.5, 0.5, "中心", "Center"], [0, 0, "左上角", "Top left"], [1, 0, "右上角", "Top right"], [0, 1, "左下角", "Bottom left"], [1, 1, "右下角", "Bottom right"]
] as const;

/** @param locale - Language of the names. @returns Starting points to choose from. */
export function paintStarts(locale: PaintLocale): readonly { readonly value: string; readonly label: string }[] {
  return starts.map(([left, top, ...name]) => ({ value: `${left},${top}`, label: paintName(locale, name) }));
}

/** @param gradient - Gradient. @returns Key of its starting point among {@link paintStarts}, or undefined for another one. */
export function matchPaintStart({ focus }: DrawingGradient): string | undefined {
  const start = starts.find(([left, top]) => focus.left === left && focus.top === top && focus.right === 1 - left && focus.bottom === 1 - top);
  return start && `${start[0]},${start[1]}`;
}

/** @param gradient - Gradient. @param start - Key of a starting point. @returns The gradient from there. */
export function changePaintStart(gradient: DrawingGradient, start: string): DrawingGradient {
  const [left, top] = start.split(",").map(Number) as [number, number];
  return { ...gradient, focus: { left, top, right: 1 - left, bottom: 1 - top } };
}

/** @param gradient - Gradient. @param type - New type. @returns The gradient in that type; one that follows the outline starts in its middle. */
export function changePaintGradientType(gradient: DrawingGradient, type: PaintGradientType): DrawingGradient {
  return { ...gradient, type, ...(type === "shape" ? { focus: middle } : {}) };
}

/** Stops after a change and the one being edited. */
export interface PaintStopEdit {
  /** Stops by position. */
  readonly stops: readonly DrawingGradientStop[];
  /** Index of the edited stop. */
  readonly active: number;
}

/**
 * Changes one stop and keeps the list in order, so that it may be dragged past others.
 *
 * @param stops - Stops by position.
 * @param active - Index of the stop.
 * @param change - Changed properties.
 * @returns New stops and where the stop is now.
 */
export function editPaintStop(stops: readonly DrawingGradientStop[], active: number, change: Partial<DrawingGradientStop>): PaintStopEdit {
  const edited = { ...stops[active]!, ...change };
  return order(stops.filter((_, index) => index !== active), edited, active);
}

/** @param stops - Stops by position. @param position - Position from zero through one. @returns Stops with one more, in the color the gradient has there. */
export function addPaintStop(stops: readonly DrawingGradientStop[], position: number): PaintStopEdit {
  return order(stops, { position, ...samplePaintStops(stops, position) });
}

/** @param stops - Stops by position. @param active - Index of the stop. @returns Stops without it; the same ones when no more can go. */
export function removePaintStop(stops: readonly DrawingGradientStop[], active: number): PaintStopEdit {
  return stops.length <= minimumPaintStops ? { stops, active }
    : { stops: stops.filter((_, index) => index !== active), active: Math.max(0, active - 1) };
}

/** Keys that move a stop, by how far. */
const stopKeys: Readonly<Record<string, number>> = { ArrowLeft: -0.01, ArrowDown: -0.01, ArrowRight: 0.01, ArrowUp: 0.01, PageDown: -0.1, PageUp: 0.1 };

/**
 * @param stops - Stops by position.
 * @param active - Index of the focused stop.
 * @param key - Pressed key.
 * @returns Stops after it, or undefined for a key that does nothing here.
 */
export function movePaintStopKey(stops: readonly DrawingGradientStop[], active: number, key: string): PaintStopEdit | undefined {
  if (key === "Delete" || key === "Backspace") return removePaintStop(stops, active);
  const step = stopKeys[key];
  return step === undefined ? undefined : editPaintStop(stops, active, { position: round(stops[active]!.position + step) });
}

/** @param x - Pointer position. @param bar - Bounds of the color bar. @returns Position on it from zero through one, in whole percent. */
export function paintStopPosition(x: number, bar: { readonly left: number; readonly width: number }): number {
  return round((x - bar.left) / Math.max(bar.width, 1));
}

/** @param position - Position. @returns The closest whole percent from zero through one. */
function round(position: number): number {
  return Math.round(Math.min(1, Math.max(0, position)) * 100) / 100;
}

/** @param rest - Other stops by position. @param stop - Stop to place. @param before - Its former index, kept among equals. @returns Stops in order. */
function order(rest: readonly DrawingGradientStop[], stop: DrawingGradientStop, before = rest.length): PaintStopEdit {
  const lower = rest.filter(other => other.position < stop.position).length, same = rest.filter(other => other.position === stop.position).length;
  const active = Math.min(lower + same, Math.max(lower, before));
  return { stops: [...rest.slice(0, active), stop, ...rest.slice(active)], active };
}
