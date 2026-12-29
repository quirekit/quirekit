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
 * Resolves the second share of tracking that East Asian text takes where the line fit balances spaces.
 *
 * @param run - Source run with its tracking.
 * @param lineFit - Paragraph line-fit policy.
 * @returns Renderer run fields, empty without tracking or balancing.
 */
export function resolveWideSpacing(run: QuireInlineTextRun, lineFit: QuireInlineLayoutOptions["lineFit"]): { readonly wideSpacing?: number } {
  const spacing = run.authoredLetterSpacing ?? run.letterSpacing ?? 0;
  return lineFit?.balanceSpaces === true && spacing !== 0 ? { wideSpacing: spacing } : {};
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
