import { parseQuireFontPixelSize } from "../../../core/font/size";
import type { RunGrapheme } from "../units";
import type { QuireTextLayoutOptions } from "../types";

// Classes measured from Word output; see docs/research/word-paragraph-tabs-punctuation-and-list-suffix.zh-CN.md.
// A closing mark's blank is its trailing half and an opening mark's its leading
// half. The full-width question mark keeps its whole cell on both sides.
const closing = new Set([..."，。、；：！）》」』】〕〉”’"]);
const opening = new Set([..."（《「『【〔〈“‘"]);

/**
 * Records the blank removed between two adjacent full-width marks as negative leading
 * spacing of the second mark, before wrapping. Wrap discards it when that mark starts
 * a physical slot, so a pair split by a line break keeps both full cells.
 *
 * The first mark of the pair decides: text without kerning keeps its full cells.
 *
 * Only glyphs that actually measure one em are admitted: a mark rendered by a
 * proportional Latin face (a curly quote outside an East Asian font) has no blank half.
 *
 * @param graphemes - Logical source graphemes after automatic spacing.
 * @param enabled - Paragraph policy from the document profile.
 * @param measureText - Measurer used once per distinct mark and font.
 * @returns Graphemes with candidate reductions; the input when nothing changes.
 */
export function markAdjacentPunctuationCompression(
  graphemes: readonly RunGrapheme[], enabled: boolean | undefined, measureText: QuireTextLayoutOptions["measureText"]
): readonly RunGrapheme[] {
  if (enabled !== true) return graphemes;
  let marked: RunGrapheme[] | undefined;
  const halves = new Map<string, number>();
  /** @param grapheme - Candidate mark. @returns Half of its em cell, or zero for a proportional glyph. */
  const half = (grapheme: RunGrapheme): number => {
    const key = `${grapheme.font}\u0000${grapheme.horizontalScale ?? 1}\u0000${grapheme.text}`;
    let value = halves.get(key);
    if (value === undefined) {
      const em = (parseQuireFontPixelSize(grapheme.font) ?? 0) * (grapheme.horizontalScale ?? 1);
      const width = measureText(grapheme.text, grapheme.font).width * (grapheme.horizontalScale ?? 1);
      value = em > 0 && Math.abs(width - em) <= em / 50 ? width / 2 : 0;
      halves.set(key, value);
    }
    return value;
  };
  for (let index = 1; index < graphemes.length; index++) {
    const left = graphemes[index - 1]!, right = graphemes[index]!;
    const pair = closing.has(left.text) ? closing.has(right.text) || opening.has(right.text)
      : opening.has(left.text) && opening.has(right.text);
    if (!pair || left.kerning === false || left.inlineFit || right.inlineFit || left.characterGrid !== undefined || right.characterGrid !== undefined
      || (left.level ?? 0) % 2 !== 0 || (right.level ?? 0) % 2 !== 0) continue;
    const leftHalf = half(left), rightHalf = half(right);
    if (leftHalf === 0 || rightHalf === 0) continue;
    const reduction = closing.has(left.text) ? leftHalf : rightHalf;
    (marked ??= [...graphemes])[index] = { ...right, spacingBefore: (right.spacingBefore ?? 0) - reduction };
  }
  return marked ?? graphemes;
}
