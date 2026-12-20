import { createQuireSpanOriginIndex, type QuireChildSpanList } from "@quirekit/layout/block-flow";
import type { QuireLayoutBox } from "../../../types";
import { readQuireSubLayoutFragments } from "../../../sub-layout";
import { createQuireProjectionSourceFlowClip, hasQuireMeasuredSourceFlowClip } from "@quirekit/layout/pagination";
import type { QuirePageBodyProjection } from "../types";
import { filterQuireContainerChildrenForProjections } from "./ownership";

/** Children that are kept whatever their range and flow box, because their content can leave their box. */
const independentChildren = createQuireSpanOriginIndex<QuireLayoutBox>((box) =>
  box.table !== undefined
  || box.paintBounds !== undefined
  || box.paintTransform !== undefined
  || box.regionProducts !== undefined
  || readQuireSubLayoutFragments(box).length > 0);

/**
 * Keeps the children of a spanned container that can contribute content to the active pages.
 *
 * The children of a block flow are ordered by document range and by flow
 * position, so the ones meeting a page range or a page's flow band form one
 * index interval each, found by bisection over origin boxes. Only those and
 * the children with independent products are placed; each is then judged by
 * the same rule as a plain child array, so the result is the same list.
 *
 * @param list - Children of a straddling container in flow order.
 * @param projections - Active page projections.
 * @returns Kept children in source order.
 */
export function filterQuireSpannedContainerChildren(
  list: QuireChildSpanList<QuireLayoutBox>,
  projections: readonly QuirePageBodyProjection[]
): readonly QuireLayoutBox[] {
  if (!projections.every(hasQuireMeasuredSourceFlowClip)) return list.toArray();
  const candidates = new Set<number>();
  independentChildren.visit(list, (index) => candidates.add(index));
  for (const projection of projections) {
    const range = projection.page.range;
    const band = createQuireProjectionSourceFlowClip(projection);
    // One neighbour on each side keeps the interval a superset at its edges;
    // the exact rule below drops whatever does not belong.
    addInterval(candidates, list.length,
      findFirst(list, (index) => readEnd(list, index) > range.from) - 1,
      findFirst(list, (index) => readStart(list, index) >= range.to) + 1);
    addInterval(candidates, list.length,
      findFirst(list, (index) => readBottom(list, index) >= band.top) - 1,
      findFirst(list, (index) => readTop(list, index) > band.bottom) + 1);
  }
  if (candidates.size === list.length) return filterQuireContainerChildrenForProjections(list.toArray(), projections);
  const picked = [...candidates].sort((left, right) => left - right).map((index) => list.at(index));
  return filterQuireContainerChildrenForProjections(picked, projections);
}

/**
 * @param target - Candidate child indexes.
 * @param count - Number of children.
 * @param from - First index, clamped into the list.
 * @param to - Exclusive end index, clamped into the list.
 */
function addInterval(target: Set<number>, count: number, from: number, to: number): void {
  for (let index = Math.max(0, from); index < Math.min(count, to); index += 1) target.add(index);
}

/**
 * @param list - Children ordered so that the predicate is false, then true.
 * @param test - Monotone predicate over the child index.
 * @returns First index satisfying the predicate, or the child count.
 */
function findFirst(list: QuireChildSpanList<QuireLayoutBox>, test: (index: number) => boolean): number {
  let low = 0;
  let high = list.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (test(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

/**
 * @param list - Children of the container.
 * @param index - Child index.
 * @returns Current document position before the child, read from its origin box.
 */
function readStart(list: QuireChildSpanList<QuireLayoutBox>, index: number): number {
  const origin = list.origin(index);
  return origin.item.range.from + origin.positionDelta;
}

/**
 * @param list - Children of the container.
 * @param index - Child index.
 * @returns Current document position after the child, read from its origin box.
 */
function readEnd(list: QuireChildSpanList<QuireLayoutBox>, index: number): number {
  const origin = list.origin(index);
  return origin.item.range.to + origin.positionDelta;
}

/**
 * @param list - Children of the container.
 * @param index - Child index.
 * @returns Current flow top of the child, read from its origin box.
 */
function readTop(list: QuireChildSpanList<QuireLayoutBox>, index: number): number {
  const origin = list.origin(index);
  return origin.item.rect.y + origin.flowDelta;
}

/**
 * @param list - Children of the container.
 * @param index - Child index.
 * @returns Flow bottom of the child.
 */
function readBottom(list: QuireChildSpanList<QuireLayoutBox>, index: number): number {
  const origin = list.origin(index);
  return origin.item.rect.y + origin.flowDelta + Math.max(0, origin.item.rect.height);
}
