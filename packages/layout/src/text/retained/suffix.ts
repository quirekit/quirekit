import { markQuireTextFragmentsSortedByLineTop } from "../flow-order";
import { cloneQuireTextFragmentWithLazyCaretStops } from "../fragment-lazy-caret-stops";
import type { QuireTextFragment } from "../types";
import { copyFragmentRangeInto } from "./merge";
import { translateQuireDocumentRange } from "../../identity/range";

/**
 * Merges retained prefix, current probe window, and shifted retained suffix.
 *
 * @param input - Retained prefix, current window, suffix shift deltas, and id data.
 * @returns Merged text fragments for the current textblock.
 */
export function mergeTextblockConvergedSuffixFragments(input: {
  /** Previous retained fragments before the local edit. */
  readonly previousFragments: readonly QuireTextFragment[];
  /** Exclusive retained prefix end index. */
  readonly retainedPrefixEndIndex: number;
  /** Current bounded probe-window fragments. */
  readonly windowFragments: readonly QuireTextFragment[];
  /** Exclusive current window end index before the converged retained suffix. */
  readonly windowEndIndex: number;
  /** First previous fragment index to shift into the retained suffix. */
  readonly shiftedSuffixStartIndex: number;
  /** Stable id used for output fragment ids. */
  readonly id: string;
  /** Document-position delta between previous and current suffix. */
  readonly rangeDelta: number;
  /** Vertical shift between previous and current converged line. */
  readonly dy: number;
}): readonly QuireTextFragment[] {
  const shiftedSuffixLength =
    input.previousFragments.length - input.shiftedSuffixStartIndex;
  const merged: QuireTextFragment[] = new Array(
    input.retainedPrefixEndIndex + input.windowEndIndex + shiftedSuffixLength
  );
  let cursor = copyFragmentRangeInto(
    input.previousFragments,
    0,
    input.retainedPrefixEndIndex,
    merged,
    0
  );
  cursor = copyFragmentRangeInto(
    input.windowFragments,
    0,
    input.windowEndIndex,
    merged,
    cursor
  );
  writeShiftedRetainedTextblockSuffixFragments({
    fragments: input.previousFragments,
    startIndex: input.shiftedSuffixStartIndex,
    id: input.id,
    rangeDelta: input.rangeDelta,
    dy: input.dy,
    target: merged,
    targetStartIndex: cursor
  });

  return markQuireTextFragmentsSortedByLineTop(merged);
}

/**
 * Writes shifted retained suffix fragments directly into a target array.
 *
 * @param input - Retained suffix source, shift deltas, and target array.
 * @returns Nothing.
 */
function writeShiftedRetainedTextblockSuffixFragments(input: {
  /** Previous retained fragments before the local edit. */
  readonly fragments: readonly QuireTextFragment[];
  /** First previous fragment index to shift. */
  readonly startIndex: number;
  /** Stable id used for output fragment ids. */
  readonly id: string;
  /** Document-position delta between previous and current suffix. */
  readonly rangeDelta: number;
  /** Vertical shift between previous and current converged line. */
  readonly dy: number;
  /** Target array receiving shifted fragments. */
  readonly target: QuireTextFragment[];
  /** First target index to write. */
  readonly targetStartIndex: number;
}): void {
  for (let index = input.startIndex; index < input.fragments.length; index += 1) {
    const fragment = input.fragments[index]!;
    const outputIndex = input.targetStartIndex + index - input.startIndex;
    const shifted = createShiftedRetainedTextblockSuffixFragment({
      fragment,
      outputId: outputIndex === index
        ? fragment.id
        : `${input.id}:text-${outputIndex}`,
      rangeDelta: input.rangeDelta,
      dy: input.dy
    });
    input.target[outputIndex] = shifted;
  }
}

/**
 * Creates a shifted retained suffix fragment without opening lazy source getters.
 *
 * Object spread reads enumerable getters on the retained source fragment. During
 * repeated input, that would materialize the previous frame's lazy caret stops
 * before the new frame knows whether selection or hit-testing needs them. This
 * clone copies only the public text-fragment fields that affect layout and paint.
 *
 * @param input - Source fragment plus id, range, and vertical shifts.
 * @returns Shifted text fragment with eager paint fields and placeholder caret stops.
 */
function createShiftedRetainedTextblockSuffixFragment(input: {
  /** Previous retained suffix fragment. */
  readonly fragment: QuireTextFragment;
  /** Text fragment id for the current output position. */
  readonly outputId: string;
  /** Document-position delta between previous and current suffix. */
  readonly rangeDelta: number;
  /** Vertical shift between previous and current converged line. */
  readonly dy: number;
}): QuireTextFragment {
  const { fragment } = input;
  return cloneQuireTextFragmentWithLazyCaretStops({
    source: fragment,
    id: input.outputId,
    range: translateQuireDocumentRange(fragment.range, input.rangeDelta),
    rect: input.dy === 0 ? fragment.rect : shiftRectY(fragment.rect, input.dy),
    baseline: fragment.baseline + input.dy,
    caretStopRangeDelta: input.rangeDelta
  });
}

/**
 * Shifts one rectangle vertically.
 *
 * @param rect - Source rectangle.
 * @param dy - Vertical delta to apply.
 * @returns Shifted rectangle.
 */
function shiftRectY(
  rect: QuireTextFragment["rect"],
  dy: number
): QuireTextFragment["rect"] {
  return {
    x: rect.x,
    y: rect.y + dy,
    width: rect.width,
    height: rect.height
  };
}
