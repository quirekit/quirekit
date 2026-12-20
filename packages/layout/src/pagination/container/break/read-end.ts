import { findQuireMeasuredGroupEnd } from "../group-policy";
import type { QuireMeasuredItemList } from "../types";

/**
 * Finds the exclusive end of the items a page-break decision may have read.
 *
 * Deciding where a page ends reads past the accepted items: the first item that
 * did not fit; as many further lines of its group as widow and orphan control
 * count; the whole group when it is kept together or kept with its successor;
 * and, behind a keep-with-next group, the group it is kept with. A retained
 * page is exact only while all of them are unchanged. The result is an upper
 * bound of what the pagination routine reads, never less.
 *
 * @param items - Ordered measured items.
 * @param breakIndex - First item that the page did not accept.
 * @param controlLines - Larger of the container's widow and orphan minimums.
 * @returns Exclusive end index of the items behind the break that the decision may depend on.
 */
export function findQuireMeasuredBreakReadEnd(
  items: QuireMeasuredItemList,
  breakIndex: number,
  controlLines = 1
): number {
  let start = breakIndex;
  let readEnd = breakIndex;
  while (start < items.length) {
    const end = findQuireMeasuredGroupEnd(items, start);
    const first = items.at(start)!;
    const chained = first.keepWithNext === true || items.at(end - 1)!.keepWithNext === true;
    if (!chained && first.keepTogether !== true) {
      // A group that may split is only counted up to its widow and orphan minimums.
      const lines = Math.max(1, controlLines, Math.trunc(first.groupWidows ?? 0), Math.trunc(first.groupOrphans ?? 0));
      return Math.min(end, start + lines);
    }
    readEnd = end;
    if (!chained) {
      break;
    }
    // A keep-with-next group is placed only together with the legal prefix of
    // its successor, so the decision also measured the group behind it.
    start = end;
  }
  return readEnd;
}
