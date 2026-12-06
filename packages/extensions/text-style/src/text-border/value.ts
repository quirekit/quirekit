import type { QuireMarkCanvasStyle } from "@quirekit/core";
import type { LitAstTextBorder, TextBorder } from "./types";

/** CSS pixels per point. */
const pixelsPerPoint = 4 / 3;

/**
 * @param value - Candidate attribute value.
 * @returns The canonical border, or undefined when the value is not one.
 */
export function readTextBorder(value: unknown): TextBorder | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { style, width, space, color } = value as Record<string, unknown>;
  if (typeof style !== "string" || style.length === 0) return undefined;
  if (width !== undefined && !isNonNegative(width)) return undefined;
  if (space !== undefined && !isNonNegative(space)) return undefined;
  if (color !== undefined && (typeof color !== "string" || !/^(auto|#[\da-f]{6})$/u.test(color))) return undefined;
  return { style, ...(width === undefined ? {} : { width }), ...(space === undefined ? {} : { space }),
    ...(color === undefined ? {} : { color }) };
}

/**
 * Projects a canonical border into the canvas style; `none` and `nil` explicitly remove an inherited border.
 *
 * @param border - Canonical border.
 * @returns Canvas border in CSS pixels, or null for no border.
 */
export function resolveTextBorderCanvasStyle(border: TextBorder): NonNullable<QuireMarkCanvasStyle["textBorder"]> | null {
  if (border.style === "none" || border.style === "nil" || border.width === 0) return null;
  // Word's default `w:sz` is 2 eighths of a point.
  return { style: border.style, lineWidth: (border.width ?? 0.25) * pixelsPerPoint, space: (border.space ?? 0) * pixelsPerPoint,
    ...(border.color === undefined || border.color === "auto" ? {} : { strokeStyle: border.color }) };
}

/**
 * @param source - LitAST textStyle attributes. @param target - Canonical attributes. @param path - Diagnostic path.
 */
export function importTextBorder(source: Readonly<Record<string, unknown>>, target: Record<string, unknown>, path: string): void {
  const value = source.textBorder as LitAstTextBorder | null | undefined;
  if (value === undefined || value === null) return;
  const border = readTextBorder({ style: value.val, ...(value.sz === undefined ? {} : { width: value.sz / 8 }),
    ...(value.space === undefined ? {} : { space: value.space }),
    ...(value.color === undefined ? {} : { color: value.color === "auto" ? "auto" : `#${value.color.toLowerCase()}` }) });
  if (border === undefined) throw new TypeError(`Unsupported textStyle.textBorder at ${path}.`);
  target.textBorder = border;
}

/**
 * @param source - Canonical attributes. @param target - LitAST textStyle attributes. @param path - Diagnostic path.
 */
export function exportTextBorder(source: Readonly<Record<string, unknown>>, target: Record<string, unknown>, path: string): void {
  if (source.textBorder === undefined || source.textBorder === null) return;
  const border = readTextBorder(source.textBorder);
  if (border === undefined) throw new TypeError(`Unsupported textStyle.textBorder at ${path}.`);
  target.textBorder = { val: border.style, ...(border.width === undefined ? {} : { sz: Math.round(border.width * 8) }),
    ...(border.space === undefined ? {} : { space: border.space }),
    ...(border.color === undefined ? {} : { color: border.color === "auto" ? "auto" : border.color.slice(1).toUpperCase() }) } satisfies LitAstTextBorder;
}

/** @param value - Candidate number. @returns Whether it is a finite non-negative number. */
function isNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
