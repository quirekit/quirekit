import type { QuireTextFragment } from "../types";
import type { QuireRetainedTextblockShape } from "./types";

/**
 * Finds the first retained line whose local text start is at or after an offset.
 *
 * @param previous - Previous retained simple textblock shape.
 * @param contentStart - Absolute document position at block content start.
 * @param offset - Textblock-local offset.
 * @returns Line index, or previous fragment count when no line starts after the offset.
 */
export function findFirstRetainedTextblockLineStartingAtOrAfter(
  previous: QuireRetainedTextblockShape,
  contentStart: number,
  offset: number
): number {
  const lineStartOffsets = previous.lineCheckpoints?.fromOffsets;
  if (lineStartOffsets !== undefined) {
    return findFirstLineStartOffsetAtOrAfter(lineStartOffsets, offset);
  }

  return findFirstFragmentStartingAtOrAfter(
    previous.fragments,
    contentStart,
    offset
  );
}

/**
 * Finds the first retained line start at or after an offset.
 *
 * @param offsets - Retained line-start offsets.
 * @param offset - Textblock-local offset.
 * @returns Line index, or `offsets.length` when no line starts after the offset.
 */
function findFirstLineStartOffsetAtOrAfter(
  offsets: readonly number[],
  offset: number
): number {
  let low = 0;
  let high = offsets.length - 1;
  let result = offsets.length;

  while (low <= high) {
    const index = Math.floor((low + high) / 2);
    const lineStartOffset = offsets[index];
    if (lineStartOffset === undefined) {
      break;
    }

    if (lineStartOffset >= offset) {
      result = index;
      high = index - 1;
    } else {
      low = index + 1;
    }
  }

  return result;
}

/**
 * Finds the first fragment whose local text start is at or after an offset.
 *
 * @param fragments - Retained fragments in line order.
 * @param contentStart - Absolute document position at block content start.
 * @param offset - Textblock-local offset.
 * @returns Fragment index, or `fragments.length` when no fragment starts after the offset.
 */
function findFirstFragmentStartingAtOrAfter(
  fragments: readonly QuireTextFragment[],
  contentStart: number,
  offset: number
): number {
  let low = 0;
  let high = fragments.length - 1;
  let result = fragments.length;

  while (low <= high) {
    const index = Math.floor((low + high) / 2);
    const fragment = fragments[index];
    if (fragment === undefined) {
      break;
    }

    if (fragment.range.from - contentStart >= offset) {
      result = index;
      high = index - 1;
    } else {
      low = index + 1;
    }
  }

  return result;
}
