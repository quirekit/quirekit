import type { QuireShapedVisualRun } from "@quirekit/renderer";

/**
 * Resolves where each run of one line sits when the paragraph aligns characters of different heights to the top,
 * centre or bottom of the line instead of the shared baseline (ISO/IEC 29500-1 §17.3.1.39).
 *
 * The line's text box is the union of its runs on the shared baseline, so the line height does not change; each run
 * then moves inside that box. Runs without measured extents stay on the baseline.
 *
 * @param alignment - Vertical alignment, or undefined for the shared baseline.
 * @param visualRuns - Visual runs of one line.
 * @returns Downward baseline offset of a run, in CSS pixels.
 */
export function resolveQuireLineTextAlignment(
  alignment: "top" | "center" | "bottom" | undefined,
  visualRuns: readonly QuireShapedVisualRun[]
): (visualRun: QuireShapedVisualRun) => number {
  if (alignment === undefined) return () => 0;
  let maxAscent = 0;
  let maxDescent = 0;
  for (const run of visualRuns) {
    maxAscent = Math.max(maxAscent, run.ascent ?? 0);
    maxDescent = Math.max(maxDescent, run.descent ?? 0);
  }
  return (run) => {
    if (run.ascent === undefined || run.descent === undefined) return 0;
    if (alignment === "top") return run.ascent - maxAscent;
    if (alignment === "bottom") return maxDescent - run.descent;
    return (maxDescent - maxAscent - (run.descent - run.ascent)) / 2;
  };
}
