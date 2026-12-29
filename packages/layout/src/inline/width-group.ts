import { segmentQuireTextGraphemes } from "../text/segments";
import type { QuireTextMeasurer } from "../text";
import type { QuireInlineTextRun } from "./types";

/**
 * Resolves horizontal scaling over a whole contiguous width group. The resolved
 * runs feed both shaping and paint. No ordinary run needs an extra measurement.
 * @param runs - Visible script runs after font selection and before shaping.
 * @param measurer - Same local CSS pixel measurer used for ordinary text.
 * @returns Runs with derived ratios, leaving mark attributes untouched.
 */
export function fitInlineWidthGroups(
  runs: QuireInlineTextRun[], measurer: QuireTextMeasurer
): QuireInlineTextRun[] {
  for (let start = 0; start < runs.length;) {
    const first = runs[start]!;
    const fit = first.inlineFit;
    if (!fit) { start++; continue; }
    if (!isFittable(first)) {
      runs[start++] = { ...first, inlineFit: undefined };
      continue;
    }
    let end = start, natural = 0;
    let uniformScale = true;
    while (end < runs.length) {
      const run = runs[end]!;
      if (run.inlineFit?.key !== fit.key || run.inlineFit.width !== fit.width || !isFittable(run)) break;
      if (run.horizontalScale !== first.horizontalScale) uniformScale = false;
      natural += (run.kerning === false ? segmentQuireTextGraphemes(run.text) : [run.text])
        .reduce((width, text) => width + measurer.measureText(text, run.font).width, 0);
      end++;
    }

    // A producer may have supplied a whole-percent compression plus tracking
    // for the fractional remainder. Preserve those origins if the ratio agrees.
    const ratio = fit.width / natural;
    const percent = Math.floor(ratio * 100 + 1e-6);
    const prepared = uniformScale && first.horizontalScale !== undefined
      && Math.round(first.horizontalScale * 100) === percent;
    if (!prepared) {
      for (let index = start; index < end; index++) {
        const run = runs[index]!;
        runs[index] = Number.isFinite(ratio) && ratio > 0
          ? { ...run, horizontalScale: ratio, letterSpacing: undefined }
          : { ...run, inlineFit: undefined };
      }
    }
    start = end;
  }
  return runs;
}

/** @param run - Visible source. @returns Whether its entire text participates in horizontal fitting. */
function isFittable(run: QuireInlineTextRun): boolean {
  return run.replacement === undefined && run.characterGrid === undefined && run.direction !== "rtl"
    && run.text.length > 0 && !/[\r\n\t]/u.test(run.text);
}
