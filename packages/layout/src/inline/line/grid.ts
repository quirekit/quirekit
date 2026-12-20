import type { QuireLineGridBox, QuireLineGridBoxInput } from "../types";

/**
 * Places one line box on a document line grid.
 *
 * Single spacing takes the smallest whole pitch count holding the glyphs. A
 * `multiple` spacing scales the pitch itself, falling back to whole pitches
 * when the scaled height cannot hold the glyphs; an `at-least` height raises
 * the grid line and puts the extra space above the text. Neither result is
 * snapped back to whole pitches, but a line whose content outgrows a `multiple`
 * box falls back to whole pitches through the growth step. Glyphs stay centred
 * in the grid line.
 *
 * @param input - Grid pitch, natural glyph box, and paragraph line spacing.
 * @returns Line height, baseline, and the growth step for taller lines.
 */
export function resolveQuireLineGridBox(input: QuireLineGridBoxInput): QuireLineGridBox {
  const { pitch, contentExtent, contentBaseline, spacing } = input;
  const gridLineHeight = Math.max(1, Math.ceil(contentExtent / pitch)) * pitch;
  const lineHeight = spacing?.mode === "multiple"
    ? (spacing.value * pitch >= contentExtent ? spacing.value * pitch : gridLineHeight)
    : spacing?.mode === "at-least" ? Math.max(gridLineHeight, spacing.value) : gridLineHeight;
  const raise = spacing?.mode === "at-least" ? lineHeight - gridLineHeight : 0;
  const baselineOffset = Math.min(lineHeight, Math.max(0,
    contentBaseline + (lineHeight - raise - contentExtent) / 2 + raise));
  const pitchCount = lineHeight / pitch;
  return {
    lineHeight,
    baselineOffset,
    ...(spacing?.mode !== "at-least" || Math.abs(pitchCount - Math.round(pitchCount)) < 1e-6 ? { lineHeightStep: pitch } : {})
  };
}
