import type { QuireRect } from "@quirekit/renderer";
import { resolveQuireTextFragmentRunRect } from "../run-geometry";
import { resolveTouchingFragments } from "../touching";
import type { QuireTextFragment } from "../types";

/**
 * Resolves the box a text gradient spreads over. Neighbours on the line with an equal effect share one, so that a
 * change of font, a proofing mark or a selection within the text does not start the gradient again.
 *
 * @param fragments - Fragments of one layout node, in line order.
 * @param index - Fragment to paint.
 * @returns Shared box, or undefined without a gradient.
 */
export function resolveTextGradientBox(fragments: readonly QuireTextFragment[], index: number): QuireRect | undefined {
  const fragment = fragments[index];
  if (fragment?.textEffect?.fill?.kind !== "gradient") return undefined;
  const { first, last } = resolveTouchingFragments(fragments, index, (left, right) => JSON.stringify(left.textEffect) === JSON.stringify(right.textEffect));
  const rects = fragments.slice(first, last + 1).map(resolveQuireTextFragmentRunRect);
  const x = Math.min(...rects.map(rect => rect.x)), y = Math.min(...rects.map(rect => rect.y));
  return { x, y, width: Math.max(...rects.map(rect => rect.x + rect.width)) - x, height: Math.max(...rects.map(rect => rect.y + rect.height)) - y };
}
