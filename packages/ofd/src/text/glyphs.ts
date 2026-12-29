import type { OFDCharacterGlyphTransform, OFDTextCode } from "../model/types";

/**
 * Convert object-wide scalar offsets to the local positions required by each TextCode.
 * A cluster with a different number of glyphs cannot be divided at a code boundary.
 * @param codes - Positioned runs in paint order.
 * @param transforms - Caller mappings across the original Unicode stream.
 * @returns An ordered list of local transforms for each positioned run.
 */
export function groupOFDGlyphTransforms(codes: readonly OFDTextCode[], transforms: readonly OFDCharacterGlyphTransform[]) {
  const groups = codes.map((): OFDCharacterGlyphTransform[] => []);
  if (!transforms.length) return groups;
  const lengths = codes.map(code => Array.from(code.text).length);
  let run = 0, origin = 0, previousEnd = 0;
  for (const map of [...transforms].sort((a, b) => a.codePosition - b.codePosition)) {
    const { codePosition, codeCount, glyphs } = map;
    if (!Number.isSafeInteger(codePosition) || codePosition < 0 || !Number.isSafeInteger(codeCount) || codeCount < 1
      || !glyphs.length || glyphs.some(id => !Number.isSafeInteger(id) || id < 0)) throw new RangeError("Invalid CGTransform.");
    if (codePosition < previousEnd) throw new RangeError("CGTransform ranges overlap.");
    previousEnd = codePosition + codeCount;
    let at = codePosition;
    // Only advance through codes once, including empty runs between two mapped scalars.
    while (at < previousEnd) {
      while (run < codes.length && at >= origin + lengths[run]!) origin += lengths[run++]!;
      if (run === codes.length) throw new RangeError("CGTransform outside TextCode range.");
      const end = Math.min(previousEnd, origin + lengths[run]!);
      if (end !== previousEnd && codeCount !== glyphs.length) throw new RangeError("A glyph cluster cannot span TextCode elements.");
      groups[run]!.push({ codePosition: at - origin, codeCount: end - at,
        glyphs: end - at === codeCount ? glyphs : glyphs.slice(at - codePosition, end - codePosition) });
      at = end;
    }
  }
  return groups;
}
