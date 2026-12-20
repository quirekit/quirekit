import { placeDrawingWarpGlyphs } from "@quirekit/drawing-geometry";
import { slideSampling } from "./sampling.ts";
import { geometryShape } from "./shapes.ts";
import type { ProjectedGlyph, PptxWarpArea, PptxWarpGlyph, PptxWarpShape } from "./types.ts";

/**
 * @param lines - Visual clusters with their measured advances.
 * @param area - Text rectangle in slide pixels.
 * @param shape - Resolved transform.
 * @param baselineOffsetEm - Normal displacement in em units, or slide font metrics for rendered previews.
 * @returns SVG-ready placements preserving each original run's style.
 */
export function placeWarpedGlyphs(lines: readonly (readonly PptxWarpGlyph[])[], area: PptxWarpArea, shape: PptxWarpShape,
  baselineOffsetEm: number | "slide" = 0): ProjectedGlyph[] {
  if (!(area.width > 0 && area.height > 0)) return [];
  const measured = baselineOffsetEm === "slide" && (shape.omitLast || shape.kind !== "path"
    || lines.every(row => row.every(g => g.inkAscent !== undefined)));
  const sampling = measured ? slideSampling(shape) : undefined;
  const button = shape.source?.preset === "textButton" && lines.length === 3;
  const size = lines[0]?.[0]?.style.size;
  const uniform = button && lines.every(row => row.length && row.every(g => g.style.size === size && hasMetrics(g)));
  const clusters = lines.flatMap((row, line) => {
    const em = row.reduce((max, glyph) => Math.max(max, glyph.style.size), 0);
    const shift = shape.kind !== "path" ? 0 : typeof baselineOffsetEm === "number"
      ? em * baselineOffsetEm : slideNormalOffset(row, em, uniform ? line : 0, button && !uniform && line === 1);
    return row.map(glyph => ({ ...glyph, glyph, line, size: glyph.style.size, shift }));
  });
  const geometry = geometryShape(shape);
  const positions = placeDrawingWarpGlyphs(clusters, area, sampling ? { ...geometry, sampling } : geometry);
  return positions.map(({ a, b, c, d, angle, x, y, ...position }, i) => {
    const { glyph, shift } = clusters[i]!;
    return { ...position, x: x + c * shift, y: y + d * shift, glyph, angle: angle * 180 / Math.PI, matrix: [a, b, c, d] };
  });
}

/** @param glyph - Slide glyph. @returns Whether the measured baseline model covers its typeface. */
function hasMetrics(glyph: PptxWarpGlyph): boolean {
  return glyph.inkAscent !== undefined && glyph.style.bold && !glyph.style.italic && /^"Arial",/iu.test(glyph.style.family);
}

/**
 * Slide PDF measurements round the cumulative baseline in points. Rounding
 * the line height instead compounds the error by the third track.
 * @param row - Clusters on this track.
 * @param size - Em size in slide pixels.
 * @param line - Row in a uniform three-track button or zero for a standalone line.
 * @param fallback - Mixed middle line without a known cumulative baseline.
 * @returns Signed normal distance in slide pixels.
 */
function slideNormalOffset(row: readonly PptxWarpGlyph[], size: number, line: number, fallback: boolean): number {
  const pt = size * 0.75;
  if (fallback || pt < 8 || pt > 40.5 || !row.every(hasMetrics)) return size * 0.19;
  const origin = pt * 1.2 * line;
  return (Math.round(origin + pt * 0.9723) - origin - pt * 0.78) / 0.75;
}
