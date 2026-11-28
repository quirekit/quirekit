import { parseQuireFontPixelSize, type QuireRect } from "@quirekit/renderer";
import type { QuireTextFragment } from "./types";

/**
 * Resolves the visual rectangle owned by one text run.
 *
 * The fragment rectangle remains the line box used by wrapping, selection, and
 * row hit testing. Character backgrounds, run-relative decorations, and carets
 * use this narrower vertical box so a tall sibling run cannot stretch them.
 *
 * @param fragment - Text fragment carrying line and optional run metrics.
 * @returns Run-relative visual rectangle, or the line box for legacy fragments.
 */
export function resolveQuireTextFragmentRunRect(
  fragment: QuireTextFragment
): QuireRect {
  const ascent = fragment.runAscent;
  const descent = fragment.runDescent;

  if (
    ascent === undefined
    || descent === undefined
    || !Number.isFinite(ascent)
    || !Number.isFinite(descent)
    || ascent < 0
    || descent < 0
  ) {
    return fragment.rect;
  }

  return {
    x: fragment.rect.x,
    y: fragment.baseline - ascent,
    width: fragment.rect.width,
    height: ascent + descent
  };
}

/** Caret extent above the baseline, in ems; binary fractions keep the box exact. */
const caretAscentEm = 15 / 16;
/** Caret extent below the baseline, in ems. */
const caretDescentEm = 1 / 4;

/**
 * Resolves the caret box for one text run from its font size and baseline.
 *
 * Carets ignore font faces and line rules so that East Asian and Latin text,
 * collapsed hidden text, paragraph ends and empty lines of one size share one
 * caret height. The box covers ideographs and Latin ascenders and descenders.
 *
 * @param fragment - Text fragment with its font and baseline.
 * @returns Caret box, or the run box when the font size cannot be read.
 */
export function resolveQuireTextFragmentCaretRect(
  fragment: QuireTextFragment
): QuireRect {
  const fontSize = parseQuireFontPixelSize(fragment.font);
  if (fontSize === null || fontSize === undefined || !(fontSize > 0)) return resolveQuireTextFragmentRunRect(fragment);
  return { x: fragment.rect.x, y: fragment.baseline - fontSize * caretAscentEm,
    width: fragment.rect.width, height: fontSize * (caretAscentEm + caretDescentEm) };
}
