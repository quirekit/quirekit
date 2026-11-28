import { textHighlightCssColors, textHighlightPaletteRows } from "@quirekit/renderer/text-decoration";

/** OOXML `ST_HighlightColor` tokens mapped to Word's paint colors, shared with other document renderers. */
export const ooxmlHighlightCssColors: Readonly<Record<string, string>> = textHighlightCssColors;

/** Word's highlighter gallery: three rows of five named colors, without white or none. */
export const wordHighlightPaletteRows: readonly (readonly string[])[] = textHighlightPaletteRows;

/**
 * Resolves OOXML named highlight tokens to CSS paint colors.
 *
 * @param color - Canonical highlight token or CSS color.
 * @returns CSS-compatible paint color.
 */
export function resolveHighlightCssColor(color: string): string {
  return ooxmlHighlightCssColors[color] ?? color;
}
