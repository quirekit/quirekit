/** Families of the fonts a measurement cache holds, used to tell which newly loaded faces affect it. */
export interface MeasuredFontFamilies {
  /** Records one CSS font shorthand passed to measurement. */
  note(font: string): void;
  /**
   * @param family - `FontFace.family` of a newly loaded face.
   * @returns Whether cached measurements may have used that family.
   */
  affects(family: string): boolean;
}

/** Size token, with optional line height, that precedes the family list in a font shorthand. */
const sizeToken = /(?:^|\s)[\d.]+(?:px|pt|pc|em|rem|ex|ch|%|vw|vh|in|cm|mm|q)(?:\/\S+)?\s+(.+)$/iu;

/**
 * Creates the family registry of one measurement cache.
 *
 * A shorthand whose family list cannot be read makes every family count, so an
 * unparsed font never keeps stale measurements.
 *
 * @returns Registry that only grows; clearing measurements keeps it as a safe superset.
 */
export function createMeasuredFontFamilies(): MeasuredFontFamilies {
  const fonts = new Set<string>();
  const families = new Set<string>();
  let lastFont: string | undefined;
  let unknown = false;
  return {
    note(font) {
      // Consecutive measurements nearly always share one font, so the common case is one comparison.
      if (font === lastFont) return;
      lastFont = font;
      if (fonts.has(font)) return;
      fonts.add(font);
      const list = sizeToken.exec(font)?.[1];
      if (list === undefined) {
        unknown = true;
        return;
      }
      for (const family of list.split(",")) families.add(normalizeFamily(family));
    },
    affects(family) {
      return unknown || typeof family !== "string" || families.has(normalizeFamily(family));
    }
  };
}

/** @param family - CSS family token, possibly quoted. @returns Case-insensitive family key. */
function normalizeFamily(family: string): string {
  return family.trim().replace(/^["']|["']$/gu, "").trim().toLocaleLowerCase("en-US");
}
