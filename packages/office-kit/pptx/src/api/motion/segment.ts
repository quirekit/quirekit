import type { AnimationUnitRange } from "./types.ts";

/** @param source - Text in reading order. @param by - Native split. @param limit - Available units.
 * @returns Ordered ranges, or null when segmentation cannot be bounded. */
export function animationTextRanges(source: string, by: "word" | "letter", limit: number): AnimationUnitRange[] | null {
  if (typeof Intl.Segmenter !== "function") return null;
  const splitter = new Intl.Segmenter(undefined, { granularity: by === "letter" ? "grapheme" : "word" });
  const ranges: AnimationUnitRange[] = [];
  for (const { segment, index } of splitter.segment(source)) {
    if (!/[^\s\u200B]/u.test(segment)) continue;
    const end = index + segment.length;
    const last = ranges.at(-1);
    if (by === "word" && last?.end === index && /^\p{P}+$/u.test(segment)) {
      ranges[ranges.length - 1] = { start: last.start, end };
      continue;
    }
    if (ranges.length === limit) return null;
    ranges.push({ start: index, end });
  }
  return ranges;
}
