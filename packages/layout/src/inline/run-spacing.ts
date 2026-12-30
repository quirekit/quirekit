import type { QuireTextLineBox } from "@quirekit/renderer";
import { resolveQuireInlineRunPosition } from "./run-slice";
import type { QuireInlineLayoutOptions, QuireInlineTextRun } from "./types";

const nonCjkComplexShapingPattern = /[\u0300-\u036f\u0590-\u08ff\u0900-\u0dff\u0e00-\u0e7f\u0f00-\u109f\u1100-\u11ff\u1780-\u17ff\u200d\ufe00-\ufefc]/u;

/**
 * Checks for complex shaping text outside the CJK ranges that are safe to
 * isolate from Latin neighbors.
 *
 * @param text - Text run to inspect.
 * @returns Whether the run should stay contiguous for conservative shaping.
 */
export function containsNonCjkComplexShapingText(text: string): boolean {
  return nonCjkComplexShapingPattern.test(text);
}

/**
 * Projects the paragraph spacing policy through the resolved run style.
 *
 * @param run - Source run with its tracking.
 * @param lineFit - Paragraph line-fit policy.
 * @returns Run properties for tracking and the line width of decorated spaces.
 */
export function resolveRunSpacing(run: QuireInlineTextRun, lineFit: QuireInlineLayoutOptions["lineFit"]) {
  const spacing = run.authoredLetterSpacing ?? run.letterSpacing ?? 0;
  const fitSpaces = lineFit?.underlineTrailingSpaces && run.textDecoration?.includes("underline")
    && run.underline?.style !== "words" && run.underline?.style !== "none";
  return {
    ...(lineFit?.balanceSpaces === true && spacing !== 0 ? { wideSpacing: spacing } : {}),
    ...(fitSpaces ? { fitSpaces: true } : {})
  };
}

/**
 * Keeps the platform's shaping for scripts whose letters join: without kerning a
 * run advances letter by letter, which would measure their isolated forms.
 *
 * @param run - Source run that may turn kerning off.
 * @returns The run, without its kerning state when its script needs joined shaping.
 */
export function keepRequiredShaping(run: QuireInlineTextRun): QuireInlineTextRun {
  return run.kerning === false && containsNonCjkComplexShapingText(run.text) ? { ...run, kerning: undefined } : run;
}

/**
 * Finds the document boundary before a physical line's trailing ordinary spaces.
 * The suffix may span several source styles. Tabs and inline objects stop it.
 * @param runs - Logical runs used to construct the renderer input.
 * @param line - Final line anchors after wrapping.
 * @returns First excluded position, or undefined when there is no trailing blank.
 */
export function resolveLineUnderlineEnd(runs: readonly QuireInlineTextRun[], line: QuireTextLineBox): number | undefined {
  let end: number | undefined;
  for (let index = line.end.run; index >= line.start.run; index--) {
    const run = runs[index];
    if (!run || run.replacement || run.inlineFit) break;
    const start = index === line.start.run ? line.start.offset : 0;
    const limit = index === line.end.run ? line.end.offset : run.text.length;
    let offset = limit;
    while (offset > start && run.text[offset - 1] === " ") offset--;
    if (offset < limit) end = resolveQuireInlineRunPosition(run, offset);
    if (offset > start) break;
  }
  return end;
}
