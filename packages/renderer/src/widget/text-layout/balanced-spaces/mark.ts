import { parseQuireFontPixelSize } from "../../../core/font/size";
import type { RunGrapheme } from "../units";
import type { QuireTextLayoutOptions } from "../types";

/** East Asian letters, kana, Hangul, their punctuation and full-width forms. */
const eastAsian = /^[\u1100-\u11FF\u2E80-\u9FFF\uA000-\uA4CF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE6F\uFF00-\uFFEF\u{1AFF0}-\u{1B2FF}\u{1F200}-\u{1F2FF}\u{20000}-\u{323AF}]/u;

/** @param grapheme - Neighbour, if any. @returns Whether it is an ordinary or non-breaking space. */
function isSpace(grapheme: RunGrapheme | undefined): boolean {
  return grapheme?.text === " " || grapheme?.text === "\u00a0";
}

/**
 * Makes a space beside East Asian text, and each of two or more spaces in a row, half an
 * em wide whatever its font gives it, and lets East Asian graphemes and those spaces take
 * their run's wide spacing. Rules measured from Word output; see
 * docs/research/word-balanced-spaces-and-kerning.zh-CN.md.
 *
 * Tracking belongs to a boundary. A fitted space owns its width even when the following
 * grapheme wraps, so that adjustment belongs to the space itself.
 *
 * @param graphemes - Logical source graphemes after automatic spacing.
 * @param enabled - Paragraph policy from the document profile.
 * @param measureText - Measurer used once per distinct space and font.
 * @returns Graphemes with the differences recorded; the input when nothing changes.
 */
export function markBalancedSpaces(
  graphemes: readonly RunGrapheme[], enabled: boolean | undefined, measureText: QuireTextLayoutOptions["measureText"]
): readonly RunGrapheme[] {
  if (enabled !== true) return graphemes;
  const differences = new Map<string, number>();
  /** @param space - Space grapheme. @returns Half an em less the font's own space, at the run's glyph scale. */
  const difference = (space: RunGrapheme): number => {
    const key = `${space.font}\u0000${space.text}`;
    let value = differences.get(key);
    if (value === undefined) {
      const em = parseQuireFontPixelSize(space.font);
      value = em === null ? 0 : em / 2 - measureText(space.text, space.font).width;
      differences.set(key, value);
    }
    return value * (space.horizontalScale ?? 1);
  };
  let marked: RunGrapheme[] | undefined;
  for (let index = 0; index < graphemes.length; index++) {
    const current = marked?.[index] ?? graphemes[index]!, next = graphemes[index + 1], previous = graphemes[index - 1];
    if (!next && !current.fitSpace) break;
    if (current.inlineFit || current.characterGrid?.mode === "cells" || (current.level ?? 0) % 2 !== 0) continue;
    const space = isSpace(current);
    const wide = space ? isSpace(previous) || isSpace(next) || eastAsian.test(previous?.text ?? "") || eastAsian.test(next?.text ?? "")
      : eastAsian.test(current.text);
    if (!wide) continue;
    const extra = space ? difference(current) : 0;
    if (current.fitSpace && Math.abs(extra) >= 1e-6) {
      (marked ??= [...graphemes])[index] = { ...current, letterSpacing: (current.letterSpacing ?? 0) + extra };
    }
    const gap = (current.fitSpace ? 0 : extra) + (current.wideSpacing ?? 0);
    if (!next || Math.abs(gap) < 1e-6) continue;
    (marked ??= [...graphemes])[index + 1] = { ...next, spacingBefore: (next.spacingBefore ?? 0) + gap };
  }
  return marked ?? graphemes;
}
