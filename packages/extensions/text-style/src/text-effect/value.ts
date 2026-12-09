import type { CommandSpec, QuireCanvasTextEffect } from "@quirekit/core";
import { createTextStyleValueCommand } from "../text-scale/command";
import type { TextEffect, TextEffectFill, TextEffectOutline, TextEffectShadow, TextEffectStop } from "./types";

/** CSS pixels per point. */
const pixelsPerPoint = 4 / 3;
const hexColor = /^#[\da-f]{6}$/iu;
const gradientPaths = new Set(["linear", "circle", "rect", "shape"]);

/**
 * @param value - Candidate attribute value.
 * @returns The canonical text effect, or undefined when the value is not one.
 */
export function readTextEffect(value: unknown): TextEffect | undefined {
  if (!isRecord(value)) return undefined;
  const fill = value.fill === undefined ? undefined : readFill(value.fill);
  const outline = value.outline === undefined ? undefined : readOutline(value.outline);
  const shadow = value.shadow === undefined ? undefined : readShadow(value.shadow);
  if (fill === null || outline === null || shadow === null) return undefined;
  const effect = { ...(fill ? { fill } : {}), ...(outline ? { outline } : {}), ...(shadow ? { shadow } : {}) };
  return Object.keys(effect).length === 0 ? undefined : effect;
}

/**
 * Projects a text effect into the canvas style in CSS pixels; colors carry their opacity.
 *
 * @param effect - Canonical text effect.
 * @returns Canvas text effect.
 */
export function resolveTextEffectCanvasStyle(effect: TextEffect): QuireCanvasTextEffect {
  const { fill, outline, shadow } = effect;
  return {
    ...(fill === undefined ? {} : { fill: fill.type === "gradient"
      ? { kind: "gradient", shape: fill.path === "linear" ? "linear" : "radial", angle: fill.angle,
        stops: fill.stops.map(stop => ({ position: stop.position, color: cssColor(stop.color, stop.opacity) })) }
      : { kind: fill.type } }),
    ...(outline === undefined ? {} : { outline: outline.color === null || outline.width <= 0 ? null
      : { color: cssColor(outline.color, outline.opacity), width: outline.width * pixelsPerPoint } }),
    ...(shadow === undefined ? {} : { shadow: { color: cssColor(shadow.color, shadow.opacity), blur: shadow.blur * pixelsPerPoint,
      distance: shadow.distance * pixelsPerPoint, direction: shadow.direction } })
  };
}

/**
 * @param source - LitAST textStyle attributes. @param target - Canonical attributes. @param path - Diagnostic path.
 */
export function importTextEffect(source: Readonly<Record<string, unknown>>, target: Record<string, unknown>, path: string): void {
  if (source.textEffect === undefined || source.textEffect === null) return;
  const effect = readTextEffect(source.textEffect);
  if (effect === undefined) throw new Error(`Unsupported LitAST textStyle.textEffect at ${path}.`);
  target.textEffect = effect;
}

/**
 * @param source - Canonical textStyle attributes. @param target - LitAST attributes. @param path - Diagnostic path.
 */
export function exportTextEffect(source: Readonly<Record<string, unknown>>, target: Record<string, unknown>, path: string): void {
  if (source.textEffect === undefined || source.textEffect === null) return;
  const effect = readTextEffect(source.textEffect);
  if (effect === undefined) throw new Error(`Unsupported Quire textStyle.textEffect at ${path}.`);
  target.textEffect = effect;
}

/**
 * Creates the command setting (or clearing) the direct text effect of the selection or caret.
 * @param unset - Whether to clear the direct value.
 * @returns Atomic command preserving every unrelated run property.
 */
export function createTextEffectCommand(unset = false): CommandSpec {
  return createTextStyleValueCommand(value => readTextEffect(value) !== undefined,
    (attributes, value: TextEffect | null) => { attributes.textEffect = value; }, unset);
}

/** @param value - Candidate fill. @returns Fill, or null when invalid. */
function readFill(value: unknown): TextEffectFill | null {
  if (!isRecord(value)) return null;
  if (value.type === "none") return { type: "none" };
  if (value.type === "solid") return isColor(value.color) && isUnit(value.opacity) ? { type: "solid", color: value.color, opacity: value.opacity } : null;
  if (value.type !== "gradient" || !gradientPaths.has(value.path as string) || !isFiniteNumber(value.angle) || typeof value.scaled !== "boolean"
    || !Array.isArray(value.stops) || value.stops.length === 0) return null;
  const stops = value.stops.map(readStop);
  return stops.every(stop => stop !== null)
    ? { type: "gradient", path: value.path as "linear", angle: value.angle, scaled: value.scaled, stops: stops as TextEffectStop[] } : null;
}

/** @param value - Candidate stop. @returns Stop, or null when invalid. */
function readStop(value: unknown): TextEffectStop | null {
  return isRecord(value) && isUnit(value.position) && isColor(value.color) && isUnit(value.opacity)
    ? { position: value.position, color: value.color, opacity: value.opacity } : null;
}

/** @param value - Candidate outline. @returns Outline, or null when invalid. */
function readOutline(value: unknown): TextEffectOutline | null {
  return isRecord(value) && isFiniteNumber(value.width) && value.width >= 0 && (value.color === null || isColor(value.color)) && isUnit(value.opacity)
    ? { width: value.width, color: value.color as string | null, opacity: value.opacity } : null;
}

/** @param value - Candidate shadow. @returns Shadow, or null when invalid. */
function readShadow(value: unknown): TextEffectShadow | null {
  return isRecord(value) && isColor(value.color) && isUnit(value.opacity) && isFiniteNumber(value.blur) && value.blur >= 0
    && isFiniteNumber(value.distance) && value.distance >= 0 && isFiniteNumber(value.direction)
    ? { color: value.color, opacity: value.opacity, blur: value.blur, distance: value.distance, direction: value.direction } : null;
}

/** @param color - `#RRGGBB`. @param opacity - Opacity. @returns CSS color with the opacity applied. */
function cssColor(color: string, opacity: number): string {
  if (opacity >= 1) return color;
  return `rgba(${[1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16)).join(", ")}, ${opacity})`;
}

/** @param value - Candidate. @returns Whether it is a plain object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** @param value - Candidate. @returns Whether it is a `#RRGGBB` color. */
function isColor(value: unknown): value is string {
  return typeof value === "string" && hexColor.test(value);
}

/** @param value - Candidate. @returns Whether it is a finite number. */
function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** @param value - Candidate. @returns Whether it lies in zero through one. */
function isUnit(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= 1;
}
