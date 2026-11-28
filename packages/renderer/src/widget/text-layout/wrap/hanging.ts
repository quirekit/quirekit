import type { BreakUnit, RunGrapheme } from "../units";

/** Full-width closing marks that may extend past the line end by one character. */
const hangingPunctuation = new Set(["，", "。", "、", "；", "：", "？", "！", "”", "’", "）", "》", "」", "』", "〉", "】"]);

/**
 * Finds the closing mark a group may hang past the line end.
 *
 * Only a group whose final grapheme is in the hanging set qualifies; a
 * segmenter may glue the mark to the preceding character in one unit.
 * Ellipses and dashes keep ordinary breaking.
 *
 * @param units - Line-breaking units in source order.
 * @param endIndex - Exclusive end of the candidate group.
 * @returns The hanging grapheme, or undefined.
 */
export function findHangingPunctuation(units: readonly BreakUnit[], endIndex: number): RunGrapheme | undefined {
  const grapheme = units[endIndex - 1]?.graphemes.at(-1);
  if (grapheme === undefined || !hangingPunctuation.has(grapheme.text)) return undefined;
  if (grapheme.replacementInlineSize !== undefined || (grapheme.level ?? 0) % 2 !== 0) return undefined;
  return grapheme;
}
