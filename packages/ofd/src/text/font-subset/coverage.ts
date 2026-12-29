import type { Font, Glyph } from "fontkit";

/**
 * A retained ID between two real glyphs can be only a hole. Compare each use
 * with the verified outlines, since matching two empty paths proves no ink.
 * @param face - Standalone subset with source-equivalent glyph shapes and metrics.
 * @param points - Required default mappings, including any generated cmap.
 * @param ids - Retained glyphs selected by native text.
 * @param uses - Unicode scalars actually drawn by each ID, including substitutions.
 */
export function verifyArchiveCoverage(
  face: Font, points: ReadonlySet<number>, ids: ReadonlySet<number>,
  uses?: ReadonlyMap<number, ReadonlySet<number>>
): void {
  const spaces = new Set<number>();
  for (const point of points) {
    const glyph = face.glyphForCodePoint(point);
    if (hasInk(glyph)) continue;
    requireSpace(glyph, point);
    spaces.add(glyph.id);
  }

  // A real space may also have been assigned to a letter by CGTransform.
  // Such an assignment cannot borrow the proof from the default space.
  for (const id of ids) {
    const glyph = face.getGlyph(id);
    if (hasInk(glyph)) continue;
    const scalars = uses?.get(id);
    if (scalars?.size) {
      for (const point of scalars) requireSpace(glyph, point);
    } else if (!spaces.has(id)) {
      throw new Error(`字形 ${id} 没有可核验的轮廓，也无法确认其为空格。`);
    }
  }
}

/** @param glyph - Decoded outline after compound glyph expansion.
 * @returns Whether the actual path has finite two-dimensional extent and draws a segment.
 */
function hasInk(glyph: Glyph): boolean {
  if (glyph.id === 0) return false;
  const { path } = glyph;
  if (!path.commands.some(segment => segment.command !== "moveTo" && segment.command !== "closePath")) return false;
  const { minX, maxX, minY, maxY } = path.bbox;
  return [minX, maxX, minY, maxY].every(Number.isFinite) && minX < maxX && minY < maxY;
}

/** @param glyph - Glyph without proven ink.
 * @param point - Scalar that references the glyph.
 */
function requireSpace(glyph: Glyph, point: number): void {
  if (glyph.id > 0 && !glyph.path.commands.length && Number.isFinite(glyph.advanceWidth)
    && glyph.advanceWidth > 0 && /^\p{Zs}$/u.test(String.fromCodePoint(point))) return;
  const code = "U+" + point.toString(16).toUpperCase().padStart(4, "0");
  throw new Error(`${code} 对应的字形 ${glyph.id} 缺少可核验的轮廓或空格字宽，请核对原始字库。`);
}
