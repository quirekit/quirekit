import { matchQuireChildSpans, type QuireChildSpanMatch } from "../../spans";
import type { QuireBlockLayoutInput } from "../block-types";
import type { QuireChildSpanList } from "../../spans";
import type { QuireWideFlowGeometry, QuireWideFlowRecord } from "./types";

/**
 * Finds the child ranges whose boxes of the previous layout are still valid.
 *
 * A range qualifies when its inputs are the same stable origin objects as
 * before, at whatever index they sit now, and the previous boxes of those
 * children can be moved. Where the flow reaches a range decides how far its
 * boxes move vertically.
 *
 * @param inputs - Child inputs of the current frame.
 * @param previous - Last layout of the container under the same geometry.
 * @returns Candidate ranges in child order with the position delta of their boxes.
 */
export function resolveQuireWideFlowCandidates(
  inputs: QuireChildSpanList<QuireBlockLayoutInput>,
  previous: QuireWideFlowRecord
): readonly QuireChildSpanMatch[] {
  const candidates: QuireChildSpanMatch[] = [];
  for (const match of matchQuireChildSpans(inputs, previous.inputs)) {
    const indexDelta = match.start - match.previousStart;
    const previousEnd = match.previousStart + match.end - match.start;
    previous.boxes.visitRange(match.previousStart, previousEnd, (span, _offset, count, index) => {
      if (!span.stable) return;
      const last = candidates[candidates.length - 1];
      if (last !== undefined && last.end === index + indexDelta && last.positionDelta === match.positionDelta
        && last.start - last.previousStart === indexDelta) {
        candidates[candidates.length - 1] = { ...last, end: last.end + count };
      } else {
        // Inputs carry no flow position; the flow delta of a range is known only where the flow reaches it.
        candidates.push({
          start: index + indexDelta, end: index + indexDelta + count, previousStart: index,
          positionDelta: match.positionDelta, flowDelta: 0
        });
      }
    });
  }
  return candidates;
}

/**
 * @param previous - Geometry of the recorded layout.
 * @param current - Geometry of the current layout.
 * @returns Whether a stable leaf has the same box up to a vertical translation.
 */
export function isSameQuireWideFlowGeometry(previous: QuireWideFlowGeometry, current: QuireWideFlowGeometry): boolean {
  // The vertical origin is not compared: a container pushed down as a whole
  // keeps its children's boxes with one flow delta.
  return previous.x === current.x
    && previous.width === current.width
    && previous.blockHeight === current.blockHeight
    && previous.blockGap === current.blockGap
    && previous.fragmentBlockSize === current.fragmentBlockSize;
}
