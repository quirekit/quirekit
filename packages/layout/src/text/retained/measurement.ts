import type { QuireTextFragment } from "../types";
import { textFragmentStylesEqual } from "./style";

/**
 * Counts matching text fragment signatures from the start of two arrays.
 *
 * @param previous - Previous measured text fragments.
 * @param current - Current measured text fragments.
 * @param rangeShift - Change in absolute document positions.
 * @returns Number of leading fragments with equivalent measured signatures.
 */
export function countMatchingTextFragmentPrefix(
  previous: readonly QuireTextFragment[],
  current: readonly QuireTextFragment[],
  rangeShift = 0
): number {
  const count = Math.min(previous.length, current.length);
  for (let index = 0; index < count; index++) {
    const left = previous[index];
    const right = current[index];
    if (!left || !right || !areShiftedTextFragmentSignaturesEqual(left, right, rangeShift)) return index;
  }
  return count;
}

/**
 * Checks whether two fragments differ only by document range translation.
 *
 * @param previous - Previous fragment.
 * @param current - Current fragment.
 * @param rangeShift - Document-position delta from previous to current.
 * @returns Whether the fragments have equivalent measured geometry and shifted ranges.
 */
function areShiftedTextFragmentSignaturesEqual(
  previous: QuireTextFragment,
  current: QuireTextFragment,
  rangeShift: number
): boolean {
  return (
    previous.id === current.id && previous.text === current.text &&
    previous.breakAfter === current.breakAfter &&
    textFragmentStylesEqual(previous, current) &&
    previous.range.from + rangeShift === current.range.from &&
    previous.range.to + rangeShift === current.range.to &&
    previous.rect.x === current.rect.x &&
    previous.rect.y === current.rect.y &&
    previous.rect.width === current.rect.width &&
    previous.rect.height === current.rect.height &&
    previous.baseline === current.baseline
  );
}
