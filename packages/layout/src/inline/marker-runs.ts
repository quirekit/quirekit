import { containsRtlCharacter, resolveBidiEmbeddingLevels, resolveBidiVisualOrder } from "@quirekit/renderer";

/** Consecutive generated-marker characters drawn in one font. */
export interface QuireMarkerTextRun {
  /** Characters in logical order. */
  readonly text: string;
  /** CSS font shorthand of the run. */
  readonly font: string;
}

/** Marker run placed in visual order with the direction it paints in. */
export interface QuireMarkerVisualRun extends QuireMarkerTextRun {
  /** Resolved direction; right-to-left runs reverse their characters and mirror paired brackets. */
  readonly direction: "ltr" | "rtl";
}

/**
 * Orders generated marker runs for painting with the Unicode bidirectional algorithm.
 *
 * The marker resolves in isolation against the paragraph base direction, so a
 * number such as “1.” in a right-to-left paragraph paints its period on the
 * left. Font runs split again wherever the embedding level changes; the pieces
 * then follow rule L2 from left to right.
 *
 * @param runs - Font runs in logical order.
 * @param baseDirection - Paragraph base direction.
 * @returns Runs in left-to-right paint order; left-to-right text keeps the input runs.
 */
export function resolveQuireMarkerVisualRuns(
  runs: readonly QuireMarkerTextRun[],
  baseDirection: "ltr" | "rtl" | "auto"
): readonly QuireMarkerVisualRun[] {
  const text = runs.map((run) => run.text).join("");
  const levels = baseDirection === "rtl" || containsRtlCharacter(text) ? resolveBidiEmbeddingLevels(text, baseDirection) : null;
  if (levels === null) return runs.map((run) => ({ text: run.text, font: run.font, direction: "ltr" }));
  // Split per UTF-16 unit level; a surrogate pair always shares one level.
  const pieces: (QuireMarkerTextRun & { readonly level: number })[] = [];
  let offset = 0;
  for (const run of runs) {
    for (let start = 0; start < run.text.length;) {
      const level = levels[offset + start]!;
      let end = start + 1;
      while (end < run.text.length && levels[offset + end] === level) end += 1;
      pieces.push({ text: run.text.slice(start, end), font: run.font, level });
      start = end;
    }
    offset += run.text.length;
  }
  return resolveBidiVisualOrder(pieces.map((piece) => piece.level)).map((index) => {
    const piece = pieces[index]!;
    return { text: piece.text, font: piece.font, direction: piece.level % 2 === 1 ? "rtl" : "ltr" };
  });
}
