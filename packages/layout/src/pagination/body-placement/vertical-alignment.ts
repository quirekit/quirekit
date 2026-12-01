import type { QuirePageGeometry } from "../geometry/types";
import type { QuirePageFragment } from "../types";
import type { QuireBodyPlacementBox, QuirePageVerticalShift, QuireProjectionBlockShift } from "./types";

/** Free space below which a page counts as full and keeps its content in place. */
const fullPageTolerance = 0.5;

/**
 * Resolves how far each page's body content moves down for the section's vertical alignment.
 *
 * Pages that share their sheet with another flow, carry page-bottom notes or have no measured
 * source band keep their content at the top. Justified pages spread the free space over the gaps
 * between blocks and stay at the top when their last block continues on the next page.
 *
 * @param pages - Section pages in physical order.
 * @param boxes - Top-level source-flow boxes paginated onto those pages.
 * @param geometry - Section geometry carrying the alignment and page-sharing facts.
 * @param isOpaque - Reports a block placed as one piece, such as a table.
 * @returns Shift per physical page index; pages without one keep their content at the top.
 */
export function resolveQuirePageVerticalShifts<Box extends QuireBodyPlacementBox>(
  pages: readonly QuirePageFragment[],
  boxes: readonly Box[],
  geometry: QuirePageGeometry,
  isOpaque: (box: Box) => boolean
): ReadonlyMap<number, QuirePageVerticalShift> {
  const shifts = new Map<number, QuirePageVerticalShift>();
  const alignment = geometry.verticalAlignment;
  if (alignment === undefined) return shifts;
  pages.forEach((page, index) => {
    if ((index === 0 && geometry.firstPageBodyTop !== undefined) || (index === pages.length - 1 && geometry.lastPageShared === true)) return;
    if (page.sourceFlowY === undefined || page.sourceFlowHeight === undefined || hasPageNotes(page)) return;
    const bottom = page.sourceFlowY + page.sourceFlowHeight;
    const blocks = collectQuireFlowBlocks(boxes, page.sourceFlowY, bottom, isOpaque);
    const last = blocks.at(-1);
    const continues = last !== undefined && (last.textFragments === undefined || last.textFragments.length === 0
      ? last.rect.y + last.rect.height > bottom + fullPageTolerance : last.textFragments.some(fragment => fragment.rect.y >= bottom));
    // Pagination drops the last block's after spacing at the page end; the alignment counts it.
    const trailing = last === undefined || continues ? 0 : Math.max(0, last.rect.y + last.rect.height - bottom);
    const used = page.columns === undefined ? page.rect.height + trailing : Math.max(0, ...page.columns.map(column => column.rect.height));
    const free = page.bodyRect.height - used;
    if (free <= fullPageTolerance) return;
    if (alignment !== "justify") shifts.set(page.pageIndex, { dy: alignment === "center" ? free / 2 : free });
    else if (page.columns === undefined && blocks.length > 1 && !continues) {
      const gap = free / (blocks.length - 1);
      shifts.set(page.pageIndex, { dy: 0, blocks: blocks.slice(1).map((block, order) => ({ from: block.range.from, dy: gap * (order + 1) })) });
    }
  });
  return shifts;
}

/**
 * Narrows a page translation to the justified shift of the block holding a document position.
 *
 * @param translation - Page translation, possibly carrying block shifts.
 * @param position - Start position of the translated box or anchor.
 * @returns The translation itself, or a copy whose `dy` includes the block's shift.
 */
export function shiftQuireTranslationForBlock<Translation extends { readonly dy: number; readonly blockShifts?: readonly QuireProjectionBlockShift[] | undefined }>(
  translation: Translation, position: number): Translation {
  const dy = readQuireBlockShift(translation.blockShifts, position);
  return dy === 0 ? translation : { ...translation, dy: translation.dy + dy };
}

/**
 * Reads the justified shift of the block holding a document position.
 *
 * @param shifts - Block shifts of a page, ordered by start position.
 * @param position - Start position of a box or anchor.
 * @returns Extra downward shift, or 0.
 */
export function readQuireBlockShift(shifts: readonly QuireProjectionBlockShift[] | undefined, position: number): number {
  let dy = 0;
  for (const shift of shifts ?? []) {
    if (shift.from > position) break;
    dy = shift.dy;
  }
  return dy;
}

/**
 * Collects the blocks overlapping a source band in flow order, looking through structural containers.
 *
 * @param boxes - Source-flow boxes.
 * @param top - Source-flow top of the band.
 * @param bottom - Source-flow bottom of the band.
 * @param isOpaque - Reports a block kept whole.
 * @returns Paragraph-level boxes and opaque blocks.
 */
export function collectQuireFlowBlocks<Box extends QuireBodyPlacementBox>(boxes: readonly Box[], top: number, bottom: number,
  isOpaque: (box: Box) => boolean): readonly Box[] {
  const blocks: Box[] = [];
  for (const box of boxes) {
    if (box.rect.y >= bottom - fullPageTolerance || box.rect.y + box.rect.height <= top + fullPageTolerance) continue;
    if (box.children !== undefined && box.children.length > 0 && box.textFragments === undefined && !isOpaque(box)) {
      blocks.push(...collectQuireFlowBlocks(box.children as readonly Box[], top, bottom, isOpaque));
    // A paragraph belongs to the pages its lines start on, not those its spacing or break reaches.
    } else if (box.textFragments === undefined || box.textFragments.length === 0
      || box.textFragments.some(fragment => fragment.rect.y >= top && fragment.rect.y < bottom)) blocks.push(box);
  }
  return blocks;
}

/** @param page - Page fragment. @returns Whether page-bottom notes occupy the page or one of its columns. */
function hasPageNotes(page: QuirePageFragment): boolean {
  return (page.noteAreaHeight ?? 0) > 0 || (page.notes?.length ?? 0) > 0 || (page.columns ?? []).some(column => (column.noteAreaHeight ?? 0) > 0);
}

