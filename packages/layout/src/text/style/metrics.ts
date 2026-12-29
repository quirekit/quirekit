import { parseQuireFontPixelSize } from "../../shaping/font-size";
import { roundQuireCssPixelSize } from "../fonts";
import type { QuireResolvedTextMetricStyle, QuireTextMetricStyle } from "./types";

/**
 * Resolves independent metric fields from inherited-to-direct style deltas.
 * @param styles - Adapter-ordered neutral styles; invalid fields do not override earlier values.
 * @returns Last valid values, with CSS spacing converted into layout pixels.
 */
export function resolveQuireTextMetricStyle(
  styles: readonly QuireTextMetricStyle[]
): QuireResolvedTextMetricStyle {
  let spacing: number | undefined;
  let shift: number | undefined;
  let offset: number | undefined;
  let scale: number | undefined;
  let inlineFit: QuireTextMetricStyle["inlineFit"];
  let characterGrid: boolean | undefined;
  let kerning: boolean | undefined;

  // Consume adapter precedence once. Keep the em shift unresolved until each
  // script run has its final font, and never multiply tracking by glyph scale.
  for (const delta of styles) {
    if (delta.inlineFit && Number.isFinite(delta.inlineFit.width) && delta.inlineFit.width > 0) inlineFit = delta.inlineFit;
    if (typeof delta.characterGrid === "boolean") characterGrid = delta.characterGrid;
    if (typeof delta.kerning === "boolean") kerning = delta.kerning;
    if (typeof delta.letterSpacing === "string") {
      const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(pt|px)$/u.exec(delta.letterSpacing.trim());
      if (match && Number.isFinite(Number(match[1]))) {
        spacing = Number(match[1]) * (match[2] === "pt" ? 96 / 72 : 1);
      }
    }
    if (typeof delta.baselineShiftEm === "number" && Number.isFinite(delta.baselineShiftEm)) {
      shift = delta.baselineShiftEm;
    }
    const absolute = readCssLength(delta.baselineOffset);
    if (absolute !== undefined) offset = absolute;
    if (delta.horizontalScale !== undefined && Number.isFinite(delta.horizontalScale) && delta.horizontalScale > 0) {
      scale = delta.horizontalScale;
    }
  }
  return {
    ...(characterGrid === undefined ? {} : { characterGrid }),
    ...(spacing === undefined ? {} : { letterSpacing: roundQuireCssPixelSize(spacing) }),
    ...(kerning === undefined ? {} : { kerning }),
    ...(shift === undefined ? {} : { baselineShiftEm: shift }),
    ...(offset === undefined ? {} : { baselineOffset: roundQuireCssPixelSize(offset) }),
    ...(inlineFit === undefined ? {} : { inlineFit }),
    ...(scale === undefined ? {} : { horizontalScale: scale })
  };
}

/**
 * @param value - Candidate signed CSS length in pt or px.
 * @returns Length in CSS pixels, or undefined when unreadable.
 */
function readCssLength(value: string | undefined): number | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(pt|px)$/u.exec(value.trim());
  return match && Number.isFinite(Number(match[1])) ? Number(match[1]) * (match[2] === "pt" ? 96 / 72 : 1) : undefined;
}

/**
 * Converts an already resolved em displacement using the actual run font, plus any absolute offset.
 * @param shift - Resolved em displacement, or undefined when no value was declared.
 * @param font - Final CSS font shorthand after script-specific font selection.
 * @param offset - Resolved absolute offset in CSS pixels, if any.
 * @returns Signed CSS-pixel displacement, or undefined for no shift or an unknown font size.
 */
export function resolveQuireTextBaselineShift(shift: number | undefined, font: string, offset?: number): number | undefined {
  const size = shift === undefined || shift === 0 ? null : parseQuireFontPixelSize(font);
  const relative = size === null ? undefined : size * shift!;
  return offset === undefined || offset === 0 ? relative : (relative ?? 0) + offset;
}
