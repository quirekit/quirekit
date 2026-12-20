import { markQuireTextFragmentsSortedByLineTop } from "../flow-order";
import type { QuireTextFragment } from "../types";

/**
 * Concatenates fragment prefixes and a suffix without slicing retained arrays.
 *
 * @param input - Fragment sources and exclusive prefix bounds.
 * @returns Combined fragment array.
 */
export function mergeTextblockFragmentRanges(input: {
  /** First fragment source. */
  readonly first: readonly QuireTextFragment[];
  /** Exclusive end index for the first source. */
  readonly firstEndIndex: number;
  /** Second fragment source. */
  readonly second: readonly QuireTextFragment[];
  /** Exclusive end index for the second source. */
  readonly secondEndIndex: number;
  /** Complete third fragment run. */
  readonly third: readonly QuireTextFragment[];
}): readonly QuireTextFragment[] {
  const segments = [[input.first, input.firstEndIndex], [input.second, input.secondEndIndex],
    [input.third, input.third.length]] as const;
  const merged: QuireTextFragment[] = new Array(input.firstEndIndex + input.secondEndIndex + input.third.length);
  let cursor = 0;
  for (const [source, end] of segments) cursor = copyFragmentRangeInto(source, 0, end, merged, cursor);
  return markQuireTextFragmentsSortedByLineTop(merged);
}

/**
 * Copies a fragment subrange into a target array.
 *
 * @param source - Source fragments.
 * @param sourceStartIndex - Inclusive source start index.
 * @param sourceEndIndex - Exclusive source end index.
 * @param target - Target array.
 * @param targetStartIndex - First target index to write.
 * @returns Next target index after the copied range.
 */
export function copyFragmentRangeInto(
  source: readonly QuireTextFragment[],
  sourceStartIndex: number,
  sourceEndIndex: number,
  target: QuireTextFragment[],
  targetStartIndex: number
): number {
  let targetIndex = targetStartIndex;
  for (let index = sourceStartIndex; index < sourceEndIndex; index += 1) {
    target[targetIndex] = source[index]!;
    targetIndex += 1;
  }

  return targetIndex;
}

/**
 * Copies a retained fragment prefix while preserving known line-order metadata.
 *
 * @param source - Source fragment array that owns the retained prefix.
 * @param endIndex - Exclusive source end index.
 * @returns Copied prefix fragments.
 */
export function copyRetainedTextblockFragmentPrefix(
  source: readonly QuireTextFragment[],
  endIndex: number
): readonly QuireTextFragment[] {
  const copied: QuireTextFragment[] = new Array(endIndex);
  copyFragmentRangeInto(source, 0, endIndex, copied, 0);

  return markQuireTextFragmentsSortedByLineTop(copied);
}

/**
 * Builds the next fragment array by copying the retained prefix once.
 *
 * Avoiding `slice(...)+spread` matters for over-page paragraphs: the retained
 * prefix can contain thousands of visual-line fragments while the suffix is only
 * the edited tail.
 *
 * @param sourceFragments - Previous fragment array that owns the retained prefix.
 * @param prefixEndIndex - Exclusive retained-prefix end index.
 * @param suffixFragments - Newly shaped suffix fragments.
 * @returns Combined retained-prefix and new-suffix fragments.
 */
export function mergeRetainedPrefixWithSuffix(
  sourceFragments: readonly QuireTextFragment[],
  prefixEndIndex: number,
  suffixFragments: readonly QuireTextFragment[]
): readonly QuireTextFragment[] {
  const merged: QuireTextFragment[] = new Array(prefixEndIndex + suffixFragments.length);

  copyFragmentRangeInto(sourceFragments, 0, prefixEndIndex, merged, 0);
  copyFragmentRangeInto(suffixFragments, 0, suffixFragments.length, merged, prefixEndIndex);
  return merged;
}
