import type { WorkbookAxisSpan } from "../../structure/types";
import type { WorkbookOutlineLevel } from "./types";

/** @param spans - Sorted disjoint intervals. @param index - Zero-based axis position.
 * @returns The interval at that position, if present. */
export function workbookOutlineSpanAt<T extends WorkbookAxisSpan>(spans: readonly T[], index: number): T | undefined {
  let low = 0, high = spans.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    const span = spans[middle]!;
    if (index < span.first) high = middle;
    else if (index > span.last) low = middle + 1;
    else return span;
  }
}

/** @param result - Ordered exact levels. @param span - Next level interval from the sweep. */
export function appendWorkbookOutlineLevel(result: WorkbookOutlineLevel[], span: WorkbookOutlineLevel): void {
  if (span.level === 0 || span.first > span.last) return;
  const previous = result.at(-1);
  if (previous?.level === span.level && previous.last + 1 === span.first) {
    result[result.length - 1] = { ...previous, last: span.last };
  } else result.push(span);
}

/** @param spans - Intervals which may overlap. @returns Sorted nonadjacent spans covering their union. */
export function unionWorkbookOutlineSpans(spans: readonly WorkbookAxisSpan[]): WorkbookAxisSpan[] {
  const result: WorkbookAxisSpan[] = [];
  for (const { first, last } of [...spans].sort((a, b) => a.first - b.first || a.last - b.last)) {
    const previous = result.at(-1);
    if (previous && previous.last + 1 >= first) {
      if (last > previous.last) result[result.length - 1] = { first: previous.first, last };
    } else result.push({ first, last });
  }
  return result;
}
