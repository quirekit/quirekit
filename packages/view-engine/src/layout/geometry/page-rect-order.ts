import type { QuireRect } from "@quirekit/renderer";

/** Object carrying one page rectangle in document space. */
export interface QuirePageRectHolder {
  /** Page rectangle in document space. */
  readonly pageRect: QuireRect;
}

/** Page count below which a page list is always tested as a whole. */
const scanPageCount = 8;

/** Whether the top and bottom edges of a page list never decrease, checked once per list. */
const orderedPageLists = new WeakMap<readonly QuirePageRectHolder[], boolean>();

/**
 * Finds the first page that can intersect a rectangle.
 *
 * Pages stacked vertically, or laid out in rows, have top and bottom edges
 * that never decrease along the list, so the pages a rectangle can intersect
 * are one run. Pages before the returned index end above the rectangle. A list
 * in any other order, a short list or a non-finite rectangle is not searched:
 * every page stays a candidate.
 *
 * @param pages - Pages in list order.
 * @param rect - Document-space rectangle.
 * @returns Index of the first candidate page.
 */
export function findQuirePageCandidateStart(pages: readonly QuirePageRectHolder[], rect: QuireRect): number {
  if (!isSearchable(pages, rect)) return 0;
  let low = 0;
  let high = pages.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    const page = pages[middle]!.pageRect;
    if (page.y + page.height >= rect.y) high = middle;
    else low = middle + 1;
  }
  return low;
}

/**
 * Finds the end of the pages that can intersect a rectangle.
 *
 * @param pages - Pages in list order.
 * @param rect - Document-space rectangle.
 * @returns Exclusive index after the last candidate page; pages from it on start below the rectangle.
 */
export function findQuirePageCandidateEnd(pages: readonly QuirePageRectHolder[], rect: QuireRect): number {
  if (!isSearchable(pages, rect)) return pages.length;
  const bottom = rect.y + rect.height;
  let low = 0;
  let high = pages.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (pages[middle]!.pageRect.y > bottom) high = middle;
    else low = middle + 1;
  }
  return low;
}

/**
 * @param pages - Pages in list order.
 * @param rect - Document-space rectangle.
 * @returns Whether the candidates of the rectangle can be found by its vertical extent.
 */
function isSearchable(pages: readonly QuirePageRectHolder[], rect: QuireRect): boolean {
  if (pages.length < scanPageCount || !Number.isFinite(rect.y) || !Number.isFinite(rect.y + rect.height)) return false;
  let ordered = orderedPageLists.get(pages);
  if (ordered === undefined) {
    ordered = isVerticallyOrdered(pages);
    orderedPageLists.set(pages, ordered);
  }
  return ordered;
}

/**
 * @param pages - Pages in list order.
 * @returns Whether neither the top nor the bottom edge decreases from one page to the next.
 */
function isVerticallyOrdered(pages: readonly QuirePageRectHolder[]): boolean {
  let top = -Infinity;
  let bottom = -Infinity;
  for (const page of pages) {
    const nextTop = page.pageRect.y;
    const nextBottom = nextTop + page.pageRect.height;
    // A non-finite edge fails both comparisons and leaves the list unsearched.
    if (!(nextTop >= top && nextBottom >= bottom)) return false;
    top = nextTop;
    bottom = nextBottom;
  }
  return true;
}
