import type { QuireTextFragment } from "./types";

/** Horizontal tolerance, in CSS pixels, for fragments that touch on one line. */
const touching = 0.5;

/**
 * Finds the fragments painted as one with a fragment: those side by side on its line that look the same.
 *
 * @param fragments - Fragments of one layout node, in line order.
 * @param index - Fragment to start from.
 * @param same - Whether two fragments share the look in question.
 * @returns First and last index of the group.
 */
export function resolveTouchingFragments(fragments: readonly QuireTextFragment[], index: number,
  same: (left: QuireTextFragment, right: QuireTextFragment) => boolean): { readonly first: number; readonly last: number } {
  /** @param at - Index of a fragment. @returns Whether the next one continues it. */
  const continues = (at: number): boolean => {
    const left = fragments[at], right = fragments[at + 1];
    return left !== undefined && right !== undefined && left.baseline === right.baseline
      && Math.abs(left.rect.x + left.rect.width - right.rect.x) <= touching && same(left, right);
  };
  let first = index, last = index;
  while (continues(first - 1)) first -= 1;
  while (continues(last)) last += 1;
  return { first, last };
}
