import type { FormulaAdaptor, FormulaElement, FormulaWrapper } from '../engine/types';
import { formulaTransform } from './transform';

/** Heights above and below the formula baseline in em. */
interface FormulaRoom {
  /** Height above the baseline. */
  readonly ascent: number;
  /** Height below the baseline. */
  readonly descent: number;
}

/**
 * Ascent and descent of Cambria Math in em. Word gives a formula the line height of its characters in that font
 * rather than of their ink, and the bundled font is lower.
 */
const characterRoom: FormulaRoom = { ascent: 0.9501953125, descent: 0.22216796875 };

/** Radical constants of Cambria Math in em: the gap over the radicand by style, and the rule with the clearance above it. */
const radicalRoom = { gap: 0.0811, displayGap: 0.1685, rule: 0.1298 };

/** How much higher than the bundled font Cambria Math raises superscripts under a radical, in em. */
const crampedSuperscriptRise = 0.3003 - 0.289;

/** Font variants of big operators and of delimiters and radicals grown to their content. */
const enlargedVariant = /^-(?:smallop|largeop|size\d+)$/u;

/**
 * Measures the room a line of text leaves for the characters of a formula.
 *
 * Grown operators, delimiters and radical signs, and accents take only their ink, so they add nothing here.
 * @param root - Exact wrapper tree used for the SVG output.
 * @param svg - SVG coordinate owner.
 * @param adaptor - Matching engine DOM adaptor.
 * @returns Heights above and below the formula baseline in em.
 */
export function formulaLineRoom(root: FormulaWrapper, svg: FormulaElement, adaptor: FormulaAdaptor): FormulaRoom {
  /**
   * Reads the baseline and scale of a wrapper; the viewBox grows downward from the baseline.
   * @param wrapper - Wrapper from the completed layout.
   * @returns Raise above the formula baseline in em and scale to the formula size.
   */
  function place(wrapper: FormulaWrapper): { raise: number; scale: number } | undefined {
    const element = wrapper.dom?.[0];
    if (!element) return undefined;
    const [, , , scale, , y] = formulaTransform(element, svg, adaptor);
    return { raise: -y / 1000, scale: Math.abs(scale) };
  }
  /**
   * Measures one part of the formula.
   * @param wrapper - Wrapper from the completed layout.
   * @returns Room of the part around the formula baseline.
   */
  function measure(wrapper: FormulaWrapper): FormulaRoom {
    const { node } = wrapper;
    if (!node.isToken) {
      const parts = wrapper.childNodes.map(measure), radicand = parts[0];
      const at = node.isKind('msqrt') || node.isKind('mroot') ? place(wrapper) : undefined;
      if (at && radicand) {
        const gap = node.attributes.get('displaystyle') === true ? radicalRoom.displayGap : radicalRoom.gap;
        parts.push({ ascent: radicand.ascent + (gap + radicalRoom.rule + crampedSuperscriptRise) * at.scale, descent: 0 });
      }
      return { ascent: Math.max(0, ...parts.map(part => part.ascent)), descent: Math.max(0, ...parts.map(part => part.descent)) };
    }
    const grown = node.isKind('mo') && (node.attributes.get('accent') === true || enlargedVariant.test(wrapper.variant)
      || ((wrapper as { readonly size?: number | null }).size ?? 0) !== 0);
    const at = grown || !['mi', 'mn', 'mtext', 'mo'].includes(node.kind) ? undefined : place(wrapper);
    return at === undefined ? { ascent: 0, descent: 0 }
      : { ascent: characterRoom.ascent * at.scale + at.raise, descent: characterRoom.descent * at.scale - at.raise };
  }
  return measure(root);
}
