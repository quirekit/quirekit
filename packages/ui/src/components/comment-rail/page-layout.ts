import type {
  QuireKitCommentOverflowMark, QuireKitCommentPageCard, QuireKitCommentPageInput, QuireKitCommentPageLayout, QuireKitCommentPlacement
} from './types';

/** Height of a card reduced to one line, and of the mark that counts hidden ones. */
export const quireCommentRowHeight = 28;

const cardGap = 12;
const rowGap = 6;
/** Farthest the selected card moves from its wanted top to make room for complete cards, and for rows. */
const completeTravel = 320;
const crowdedTravel = 120;
/** No card is lower than this, so a page with many is known to be crowded before any is measured. */
const leastCardHeight = 64;

/** Vertical room in rail pixels. */
interface Room { /** Upper bound. */ readonly from: number; /** Lower bound. */ readonly to: number }

/**
 * Tells a page that may show every card complete from one that cannot, without card heights.
 * @param count - Cards of the page.
 * @param pageHeight - Height of the page in rail pixels.
 * @returns Whether heights are worth measuring.
 */
export function mayQuireCommentPageFit(count: number, pageHeight: number): boolean {
  return count * (leastCardHeight + cardGap) - cardGap <= pageHeight;
}

/**
 * Arranges the cards of one page between its top and bottom. While there is room all cards are
 * complete; then all but the expanded ones are rows; then the rows farthest from the selected
 * card are counted by a mark.
 * @param input - Cards, page bounds and selected card.
 * @returns Placement of every card and the marks for hidden ones.
 */
export function layoutQuireCommentPage(input: QuireKitCommentPageInput): QuireKitCommentPageLayout {
  return layoutComplete(input) ?? layoutCrowded(input);
}

/**
 * Keeps every card complete when they fit and the selected one stays close to its wanted top.
 * @param input - Page input.
 * @returns Arrangement, or null when the page is crowded.
 */
function layoutComplete({ cards, pageTop, pageBottom, selected }: QuireKitCommentPageInput): QuireKitCommentPageLayout | null {
  const take = (items: readonly QuireKitCommentPageCard[]): number => items.reduce((sum, card) => sum + card.cardHeight + cardGap, 0);
  if (take(cards) - cardGap > pageBottom - pageTop) return null;
  const heightOf = (card: QuireKitCommentPageCard): number => card.cardHeight;
  let tops: readonly number[];
  if (selected === undefined) tops = stack(cards, heightOf, { from: pageTop, to: pageBottom }, cardGap);
  else {
    const { index, limit = Infinity } = selected, height = cards[index]!.cardHeight;
    const above = cards.slice(0, index), below = cards.slice(index + 1);
    const wanted = Math.max(Math.min(selected.top, pageBottom - height), pageTop);
    const top = Math.max(Math.min(wanted, pageBottom - take(below) - height), pageTop + take(above));
    if (Math.abs(top - wanted) > Math.min(completeTravel, limit)) return null;
    tops = [
      ...stack(above, heightOf, { from: pageTop, to: top - cardGap }, cardGap), top,
      ...stack(below, heightOf, { from: top + height + cardGap, to: pageBottom }, cardGap)
    ];
  }
  return { crowded: false, placements: tops.map(top => ({ kind: 'card', top })), marks: [] };
}

/**
 * Reduces cards to rows around the selected one and hides those without room.
 * @param input - Page input.
 * @returns Crowded arrangement.
 */
function layoutCrowded({ cards, pageTop, pageBottom, selected }: QuireKitCommentPageInput): QuireKitCommentPageLayout {
  const placements: QuireKitCommentPlacement[] = cards.map(() => ({ kind: 'hidden' }));
  const marks: QuireKitCommentOverflowMark[] = [];
  const write = (range: readonly number[], above: boolean, room: Room): void => placeSide(cards, range, above, room, placements, marks);
  const indexes = cards.map((_, index) => index);
  if (selected === undefined) {
    write(indexes, false, { from: pageTop, to: pageBottom });
    return { crowded: true, placements, marks };
  }
  const { index, held, limit = Infinity } = selected, height = cards[index]!.cardHeight;
  const travel = held ? 0 : Math.min(crowdedTravel, limit);
  const above = cards.slice(0, index), below = cards.slice(index + 1);
  const take = (items: readonly QuireKitCommentPageCard[]): number => items.reduce((sum, card) => sum + crowdedHeight(card) + rowGap, 0);
  /** @param items - One side. @returns Room it needs with every row it has hidden behind a mark. */
  const least = (items: readonly QuireKitCommentPageCard[]): number => take(items.filter(card => card.expanded))
    + (items.some(card => !card.expanded) ? quireCommentRowHeight + rowGap : 0);
  // The selected card gives way to a side that lacks room while the other has some left.
  const wanted = Math.max(Math.min(selected.top, pageBottom - height), pageTop);
  const lowest = pageTop + take(above), highest = pageBottom - take(below) - height;
  let top = wanted;
  if (wanted < lowest) top = Math.min(lowest, wanted + travel, Math.max(highest, wanted));
  else if (wanted > highest) top = Math.max(highest, wanted - travel, Math.min(lowest, wanted));
  // Both sides keep one line. A card higher than the page covers others rather than leaving the page.
  top = Math.max(Math.min(Math.max(Math.min(top, pageBottom - least(below) - height), pageTop + least(above)), pageBottom - height), 0);
  placements[index] = { kind: 'card', top };
  write(indexes.slice(0, index), true, { from: pageTop, to: top - rowGap });
  write(indexes.slice(index + 1), false, { from: top + height + rowGap, to: pageBottom });
  return { crowded: true, placements, marks };
}

/**
 * Places one side of a crowded page.
 * @param cards - Every card of the page.
 * @param range - Indexes of this side, in order.
 * @param above - Whether the side is above the selected card, so its first rows go first.
 * @param room - Room of the side.
 * @param placements - Receives the placements of this side.
 * @param marks - Receives the mark of this side, if any.
 */
function placeSide(
  cards: readonly QuireKitCommentPageCard[], range: readonly number[], above: boolean, room: Room,
  placements: QuireKitCommentPlacement[], marks: QuireKitCommentOverflowMark[]
): void {
  let need = range.reduce((sum, index) => sum + crowdedHeight(cards[index]!) + rowGap, -rowGap), count = 0;
  let nearest: number | undefined;
  // The first hidden row turns into the mark, so only later ones free room.
  for (const index of above ? range : [...range].reverse()) {
    if (need <= room.to - room.from + 0.01) break;
    if (cards[index]!.expanded) continue;
    if (count > 0) need -= quireCommentRowHeight + rowGap;
    count += 1;
    nearest = index;
  }
  const shown = range.filter(index => cards[index]!.expanded || nearest === undefined || (above ? index >= nearest : index <= nearest));
  const tops = stack(shown.map(index => cards[index]!), crowdedHeight, room, rowGap);
  shown.forEach((index, at) => {
    if (index === nearest) marks.push({ top: tops[at]!, count, nearest });
    else placements[index] = { kind: cards[index]!.expanded ? 'card' : 'row', top: tops[at]! };
  });
}

/** @param card - Card of a crowded page. @returns Its height there. */
function crowdedHeight(card: QuireKitCommentPageCard): number { return card.expanded ? card.cardHeight : quireCommentRowHeight; }

/**
 * Puts each card at its text, below the one before, and high enough to leave room for those after it.
 * @param cards - Cards in order.
 * @param heightOf - Height each card takes here.
 * @param room - Room for all of them.
 * @param gap - Space between two cards.
 * @returns Card tops.
 */
function stack(
  cards: readonly QuireKitCommentPageCard[], heightOf: (card: QuireKitCommentPageCard) => number, room: Room, gap: number
): readonly number[] {
  let rest = cards.reduce((sum, card) => sum + heightOf(card) + gap, -gap), least = room.from;
  return cards.map(card => {
    const height = heightOf(card), top = Math.max(Math.min(card.anchorTop, room.to - rest), least);
    rest -= height + gap;
    least = top + height + gap;
    return top;
  });
}
