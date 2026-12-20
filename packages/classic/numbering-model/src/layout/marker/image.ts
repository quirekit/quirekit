import type { ResolvedWordNumberingMarker } from "../../types";
import type { WordNumberingMarkerImage } from "../types";

const pointsPerCssPixel = 72 / 96;

/**
 * Resolves the picture a picture-bullet marker draws and its size.
 *
 * Word scales the shape declared by `w:numPicBullet` with the marker font size:
 * measured output fits `shape × (fontSize − 2pt) / 12pt`, independent of the font family.
 * A shape without a declared size takes the font size. The picture sits on the baseline.
 *
 * @param marker - Resolved Word numbering marker.
 * @param markerFont - Effective marker CSS font shorthand.
 * @returns Picture and its CSS pixel size, or undefined for text markers.
 */
export function resolveWordNumberingMarkerImage(
  marker: ResolvedWordNumberingMarker,
  markerFont: string
): WordNumberingMarkerImage | undefined {
  const picture = marker.pictureBullet;
  if (picture === undefined) return undefined;
  const fontPx = Number(/(\d+(?:\.\d+)?)px/u.exec(markerFont)?.[1] ?? 16);
  const fontPt = fontPx * pointsPerCssPixel;
  const scale = Math.max(fontPt - 2, 1) / 12;
  const widthPt = picture.widthPt ?? picture.heightPt ?? fontPt;
  const heightPt = picture.heightPt ?? picture.widthPt ?? fontPt;
  return {
    href: picture.src,
    width: round(widthPt * scale / pointsPerCssPixel),
    height: round(heightPt * scale / pointsPerCssPixel)
  };
}

/**
 * Rounds one CSS pixel length to stable precision.
 *
 * @param value - Raw CSS pixel length.
 * @returns Length rounded to four fractional digits.
 */
function round(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}
