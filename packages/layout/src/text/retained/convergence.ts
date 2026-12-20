import type { QuireTextFragment } from "../types";
import { fragmentRowsMatch } from "./rows";
import { textFragmentStylesEqual } from "./style";

/**
 * Finds a retained suffix line that matches the current bounded layout window.
 *
 * @param input - Previous and current fragments plus candidate bounds.
 * @returns Matching line indexes, or undefined when wrapping has not converged.
 */
export function findConvergedSuffixLine(input: {
  readonly previousFragments: readonly QuireTextFragment[];
  readonly windowFragments: readonly QuireTextFragment[];
  readonly firstCandidateIndex: number;
  readonly maxCandidateIndex: number;
  readonly rangeDelta: number;
}):
  | {
      readonly previousIndex: number;
      readonly windowIndex: number;
      readonly windowFragment: QuireTextFragment;
    }
  | undefined {
  let windowSearchIndex = 0;

  for (
    let previousIndex = input.firstCandidateIndex;
    previousIndex <= input.maxCandidateIndex;
    previousIndex += 1
  ) {
    const previous = input.previousFragments[previousIndex];
    if (previous === undefined) {
      continue;
    }

    const shiftedRangeFrom = previous.range.from + input.rangeDelta;
    const shiftedRangeTo = previous.range.to + input.rangeDelta;
    while (windowSearchIndex < input.windowFragments.length) {
      const candidate = input.windowFragments[windowSearchIndex];
      if (
        candidate === undefined ||
        !doesTextFragmentRangeSortBeforeEndpoints(
          candidate.range,
          shiftedRangeFrom,
          shiftedRangeTo
        )
      ) {
        break;
      }
      windowSearchIndex += 1;
    }

    const windowFragment = input.windowFragments[windowSearchIndex];
    if (
      windowFragment !== undefined &&
      isTextFragmentRangeEqualToEndpoints(
        windowFragment.range,
        shiftedRangeFrom,
        shiftedRangeTo
      ) &&
      fragmentRowsMatch(input.previousFragments, previousIndex, input.windowFragments, windowSearchIndex,
        (left, right) => textFragmentLineSignatureMatches(left, right, input.rangeDelta))
    ) {
      return { previousIndex, windowIndex: windowSearchIndex, windowFragment };
    }
  }

  return undefined;
}

/**
 * Checks whether a text fragment range has the supplied endpoints.
 *
 * @param range - Fragment range to compare.
 * @param from - Expected inclusive start position.
 * @param to - Expected exclusive end position.
 * @returns Whether both ranges have the same endpoints.
 */
function isTextFragmentRangeEqualToEndpoints(
  range: QuireTextFragment["range"],
  from: number,
  to: number
): boolean {
  return range.from === from && range.to === to;
}

/**
 * Checks whether a fragment range sorts before supplied document endpoints.
 *
 * @param left - Candidate fragment range.
 * @param rightFrom - Target inclusive start position.
 * @param rightTo - Target exclusive end position.
 * @returns Whether `left` appears before `right`.
 */
function doesTextFragmentRangeSortBeforeEndpoints(
  left: QuireTextFragment["range"],
  rightFrom: number,
  rightTo: number
): boolean {
  return left.from < rightFrom || (left.from === rightFrom && left.to < rightTo);
}

/**
 * Compares retained and current line fragments after applying a document shift.
 *
 * @param previous - Previous retained fragment.
 * @param current - Current fragment from a bounded layout window.
 * @param rangeDelta - Document-position delta between previous and current suffix.
 * @returns Whether layout has converged at this line.
 */
function textFragmentLineSignatureMatches(
  previous: QuireTextFragment,
  current: QuireTextFragment,
  rangeDelta: number
): boolean {
  return (
    previous.range.from + rangeDelta === current.range.from && previous.range.to + rangeDelta === current.range.to &&
    previous.text === current.text &&
    textFragmentStylesEqual(previous, current, true) &&
    previous.rect.x === current.rect.x &&
    previous.rect.width === current.rect.width &&
    previous.rect.height === current.rect.height &&
    previous.baseline - previous.rect.y === current.baseline - current.rect.y &&
    caretStopsMatchAfterShift(previous, current, rangeDelta)
  );
}


/**
 * Compares caret stops after shifting document positions.
 *
 * @param previous - Previous retained fragment.
 * @param current - Current fragment from a bounded layout window.
 * @param rangeDelta - Document-position delta between previous and current suffix.
 * @returns Whether caret geometry and shifted positions match.
 */
function caretStopsMatchAfterShift(
  previous: QuireTextFragment,
  current: QuireTextFragment,
  rangeDelta: number
): boolean {
  if (previous.caretStops.length !== current.caretStops.length) {
    return false;
  }

  for (let index = 0; index < previous.caretStops.length; index += 1) {
    const previousStop = previous.caretStops[index];
    const currentStop = current.caretStops[index];
    if (
      previousStop === undefined ||
      currentStop === undefined ||
      previousStop.localX !== currentStop.localX ||
      previousStop.position.bias !== currentStop.position.bias ||
      previousStop.position.pos + rangeDelta !== currentStop.position.pos
    ) {
      return false;
    }
  }

  return true;
}
