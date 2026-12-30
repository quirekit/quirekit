import type { TextSpacingGrapheme } from "./types";

const cjkLetter = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const eastAsianCell = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u;
const distributableText = /^[\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Number}\p{Punctuation}\p{Symbol}\p{Mark}\u0020\u200d]+$/u;

/**
 * Admits the common non-cursive distribution slice without splitting graphemes.
 * @param grapheme - Complete source grapheme and its resolved direction/object role.
 * @returns Whether character-boundary spacing is safe for this grapheme.
 */
export function canDistributeGrapheme(grapheme: TextSpacingGrapheme): boolean {
  return (grapheme.level ?? 0) % 2 === 0 && grapheme.replacementInlineSize === undefined
    && distributableText.test(grapheme.text);
}

/**
 * Allocates remaining slot width after wrapping without mutating shaped data.
 * Unsupported tab/mixed-direction rows retain their existing natural geometry.
 *
 * @param graphemes - Logical source graphemes of one slot.
 * @param advances - Mutable copy of natural advances, shared with cluster construction.
 * @param width - Available local slot width.
 * @param mode - Word/CJK opportunities for justify; spaces and East Asian cells for distribute.
 * @param isBoundaryLocked - Optional shaping constraint on adjacent complete graphemes.
 * @returns Changed cluster indices and their layout-only trailing advance delta.
 */
export function expandTextSlotAdvances<Grapheme extends TextSpacingGrapheme>(
  graphemes: readonly Grapheme[],
  advances: number[],
  width: number,
  mode: "justify" | "distribute",
  isBoundaryLocked?: (left: Grapheme, right: Grapheme) => boolean
): ReadonlyMap<number, number> {
  const changed = new Map<number, number>();
  if (!Number.isFinite(width) || graphemes.some((item) =>
    item.text === "\t" || (item.level ?? 0) % 2 !== 0 || item.replacementInlineSize !== undefined
  )) return changed;
  if (mode === "distribute" && !graphemes.every(canDistributeGrapheme)) return changed;

  let first = 0;
  let end = graphemes.length;
  while (first < end && graphemes[first]!.text === " ") first += 1;
  while (end > first && graphemes[end - 1]!.text === " ") end -= 1;
  // Distribute keeps Latin words and numbers whole: it widens spaces and the
  // boundaries between adjacent East Asian cells, and spreads every character
  // only when a line offers neither.
  const collect = (accept: (current: Grapheme, next: Grapheme) => boolean): number[] => {
    const found: number[] = [];
    for (let index = first; index < end - 1; index += 1) {
      const current = graphemes[index]!;
      const next = graphemes[index + 1]!;
      // Shaped cluster interiors remain indivisible, including necessary ligatures.
      if (!isBoundaryLocked?.(current, next) && accept(current, next)) found.push(index);
    }
    return found;
  };
  let opportunities = mode === "justify"
    ? collect((current, next) => current.text === " " || (cjkLetter.test(current.text) && cjkLetter.test(next.text)))
    : collect((current, next) => current.text === " " || (eastAsianCell.test(current.text) && eastAsianCell.test(next.text)));
  if (mode === "distribute" && opportunities.length === 0) opportunities = collect(() => true);
  if (opportunities.length === 0) return changed;
  // Trailing spaces never offer expansion points. A fitted space and any
  // blanks before it still consume real width before we divide the slack.
  let measuredEnd = graphemes.length;
  while (measuredEnd > end && !graphemes[measuredEnd - 1]!.fitSpace) measuredEnd -= 1;
  const natural = advances.slice(0, measuredEnd).reduce((sum, advance) => sum + advance, 0);
  const remaining = width - natural;
  if (remaining <= 0) return changed;

  // Source whitespace keeps its anchors, but trailing blanks cannot consume the
  // expandable text width. The final opportunity absorbs floating-point residue.
  for (let index = measuredEnd; index < advances.length; index += 1) {
    if (advances[index] !== 0) changed.set(index, -advances[index]!);
    advances[index] = 0;
  }
  const share = remaining / opportunities.length;
  let allocated = 0;
  opportunities.forEach((index, position) => {
    const extra = position === opportunities.length - 1 ? remaining - allocated : share;
    advances[index] = advances[index]! + extra;
    allocated += extra;
    changed.set(index, extra);
  });
  return changed;
}
