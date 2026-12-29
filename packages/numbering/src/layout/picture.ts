import type { MarkerPicture } from "./types";

/**
 * Sizes a picture bullet for the text it stands before.
 *
 * Word scales the declared shape with the marker's font size: measured output fits
 * `shape × (font size − 2pt) / 12pt`, whatever the font. A shape without a size takes the font size.
 *
 * @param picture - Declared size.
 * @param fontSizePt - Font size of the marker in points.
 * @returns Drawn size in points.
 */
export function resolvePictureSize(picture: MarkerPicture, fontSizePt: number): { readonly width: number; readonly height: number } {
  const scale = Math.max(fontSizePt - 2, 1) / 12;
  return {
    width: (picture.widthPt ?? picture.heightPt ?? fontSizePt) * scale,
    height: (picture.heightPt ?? picture.widthPt ?? fontSizePt) * scale
  };
}
