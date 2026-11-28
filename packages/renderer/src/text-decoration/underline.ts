import type { TextUnderlineGeometry, TextWaveCurve } from "./types";

/**
 * Resolves the geometry of a Word underline style from the glyph size.
 * Word-only underlines use single-line geometry; callers split them at whitespace.
 * @param style - Standard underline token. @param fontSize - Glyph size. @param minimumUnit - Smallest visible line width in the same unit.
 * @returns Geometry, or undefined for `none`.
 */
export function resolveTextUnderlineGeometry(style: string, fontSize: number, minimumUnit: number): TextUnderlineGeometry | undefined {
  if (style === "none") return undefined;
  const unit = Math.max(minimumUnit, fontSize / 18), width = /heavy|thick/iu.test(style) ? unit * 2 : unit;
  const wave = /wav/iu.test(style), dash = underlineDash(style, unit);
  return { unit, width, offset: Math.max(minimumUnit * 2, width * 2), lines: style === "double" || style === "wavyDouble" ? 2 : 1,
    gap: unit * (wave ? 4 : 3), ...(dash ? { dash } : {}), ...(wave ? { wave: { amplitude: unit * 1.5, step: unit * 4 } } : {}) };
}

/**
 * Builds an alternating quadratic wave from one x to another, starting below the centre line.
 * @param fromX - Start. @param toX - End. @param y - Centre line. @param amplitude - Control displacement. @param step - On-curve spacing.
 * @returns Segments following an initial move to `(fromX, y)`.
 */
export function resolveTextWaveCurves(fromX: number, toX: number, y: number, amplitude: number, step: number): readonly TextWaveCurve[] {
  const curves: TextWaveCurve[] = [];
  for (let x = fromX; x < toX; x += step) {
    const nextX = Math.min(x + step, toX);
    curves.push({ control: { x: x + (nextX - x) / 2, y: y + (curves.length % 2 === 0 ? amplitude : -amplitude) }, point: { x: nextX, y } });
  }
  return curves;
}

/** @param style - Standard pattern. @param unit - Normal line width. @returns Dash pattern or undefined for a solid stroke. */
function underlineDash(style: string, unit: number): readonly number[] | undefined {
  const pattern = /dotted/iu.test(style) ? [1, 2]
    : /dotdot|dotdotheavy/iu.test(style) ? [6, 2, 1, 2, 1, 2]
    : /dotdash|dashdot/iu.test(style) ? [6, 2, 1, 2]
    : /long/iu.test(style) ? [10, 3]
    : /dash/iu.test(style) ? [5, 3] : undefined;
  return pattern?.map(value => value * unit);
}
