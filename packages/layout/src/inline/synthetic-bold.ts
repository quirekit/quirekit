import { roundQuireCssPixelSize } from "../text/fonts";
import type { QuireTextMeasurer } from "../text";
import type { QuireInlineTextRun } from "./types";

/** Bold weights in a CSS font shorthand; other runs skip the measurer read. */
const boldWeight = /(?:^|\s)(?:bold|[6-9]00)(?=\s)/u;

/**
 * Widens a bold run whose font has no bold face by the measurer's synthesized-bold advance.
 *
 * Word tracks synthesized bold slightly wider than regular text. Folding the advance into
 * the run's letter spacing lets wrapping, caret geometry, painting and exports share it.
 * Character-grid runs keep the grid's pitch.
 *
 * @param run - Visible source run with its final script font.
 * @param measurer - Layout measurer; only browser measurers report the advance.
 * @returns The run with widened letter spacing, or the same run when nothing changes.
 */
export function applyQuireSyntheticBoldAdvance(
  run: QuireInlineTextRun,
  measurer: QuireTextMeasurer
): QuireInlineTextRun {
  if (run.replacement !== undefined || run.characterGrid !== undefined || run.text === "" || !boldWeight.test(run.font)) return run;
  const advance = measurer.measureText("", run.font).syntheticBoldAdvance;
  if (advance === undefined || !(advance > 0)) return run;
  return { ...run, letterSpacing: roundQuireCssPixelSize((run.letterSpacing ?? 0) + advance), authoredLetterSpacing: run.letterSpacing ?? 0 };
}
