/**
 * Horizontal shift per unit of height of a synthetic italic: readers skew upright glyphs 12° about the baseline when
 * text asks for `Italic` and the face has no slant of its own. Writers size text frames with it so the slanted ink fits.
 */
export const ofdSyntheticItalicSlant = Math.tan((12 * Math.PI) / 180);
