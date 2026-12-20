import { describe, expect, it } from "vitest";
import { layoutQuireCommentPage, mayQuireCommentPageFit, quireCommentRowHeight } from "./page-layout";
import type { QuireKitCommentPageCard, QuireKitCommentPageLayout } from "./types";

describe("paged comment rail", () => {
  it("keeps few cards at their text or below the one before", () => {
    const layout = arrange(cards([-8, 40, 60, 400], 50));
    expect(layout).toMatchObject({ crowded: false, marks: [] });
    expect(tops(layout)).toEqual([0, 62, 124, 400]);
    expect(arrange([]).placements).toEqual([]);
  });

  it("keeps cards at the end of a page on it", () => {
    expect(tops(arrange(cards([900, 950, 980], 50)))).toEqual([826, 888, 950]);
  });

  it("aligns the selected card and moves the others, or moves it where there is no room above", () => {
    expect(tops(arrange(cards([300, 310, 320, 330], 50), 2))).toEqual([196, 258, 320, 382]);
    expect(tops(arrange(cards([10, 20, 60, 70], 50), 2))).toEqual([0, 62, 124, 186]);
  });

  it("uses rows before the selected card is far from its text, then hides the farthest", () => {
    // Five complete cards above put it 309 below its text.
    expect(arrange(cards(Array.from({ length: 6 }, (_, index) => 100 + index), 71), 5).placements[5]).toEqual({ kind: "card", top: 415 });
    const seven = cards(Array.from({ length: 7 }, (_, index) => 100 + index), 71);
    const rows = arrange(seven, 6);
    expect(rows).toMatchObject({ crowded: true, marks: [] });
    expect(rows.placements[6]).toEqual({ kind: "card", top: 204 });
    const nine = cards(Array.from({ length: 9 }, (_, index) => 100 + index), 71);
    const merged = arrange(nine, 8);
    expect(merged.placements[8]).toEqual({ kind: "card", top: 228 });
    expect(merged.marks).toMatchObject([{ count: 3, nearest: 2 }]);
    check(nine.map((card, index) => ({ ...card, expanded: index === 8 })), merged);
  });

  it("leaves a card chosen in the rail where it is, and one at the window end in the window", () => {
    const seven = cards(Array.from({ length: 7 }, (_, index) => 100 + index), 71);
    expect(arrange(seven, 6, { held: true }).placements[6]).toEqual({ kind: "card", top: 106 });
    expect(arrange(seven, 6, { limit: 50 }).placements[6]).toEqual({ kind: "card", top: 156 });
    // Complete cards still push it, as nothing folds then.
    const two = cards([100, 110], 71);
    expect(tops(arrange(two, 1, { held: true }))).toEqual([27, 110]);
    expect(tops(arrange(cards([0, 10], 71), 1, { held: true }))).toEqual([0, 83]);
  });

  it("hides from the page end without a selection and from both ends around a selection", () => {
    const many = cards(Array.from({ length: 80 }, (_, index) => 100 + 10 * index), 71);
    expect(mayQuireCommentPageFit(many.length, 1000)).toBe(false);
    const idle = arrange(many);
    expect(idle.marks).toHaveLength(1);
    expect(idle.placements[0]).toEqual({ kind: "row", top: 20 });
    expect(idle.placements[79]).toEqual({ kind: "hidden" });
    check(many, idle);
    for (const index of [0, 1, 20, 40, 78, 79]) {
      const items = many.map((card, at) => at === index ? { ...card, expanded: true } : card);
      const layout = arrange(items, index);
      check(items, layout);
      const placed = layout.placements[index]!;
      expect(placed.kind === "card" && Math.abs(placed.top - many[index]!.anchorTop)).toBeLessThanOrEqual(120);
      for (const mark of layout.marks) {
        expect(layout.placements[mark.nearest + (mark.nearest < index ? 1 : -1)]?.kind).not.toBe("hidden");
      }
    }
  });

  it("never hides unsent text", () => {
    const items = cards(Array.from({ length: 80 }, (_, index) => 100 + 10 * index), 71)
      .map((card, index) => [2, 40, 70].includes(index) ? { ...card, expanded: true } : card);
    const layout = arrange(items, 40);
    expect([2, 40, 70].map(index => layout.placements[index]!.kind)).toEqual(["card", "card", "card"]);
    check(items, layout);
  });

  it("ends a card that is higher than the page at the page bottom", () => {
    const items = cards([2100, 2110], 400).map((card, index) => ({ ...card, expanded: index === 1 }));
    expect(layoutQuireCommentPage({ cards: items, pageTop: 2000, pageBottom: 2280, selected: { index: 1, top: 2110 } }).placements[1])
      .toEqual({ kind: "card", top: 1880 });
    expect(layoutQuireCommentPage({ cards: cards([40], 400), pageTop: 24, pageBottom: 300, selected: { index: 0, top: 40 } }).placements)
      .toEqual([{ kind: "card", top: 0 }]);
  });
});

/** @param anchors - Text tops. @param height - Height of every card. @returns Cards that may become rows. */
function cards(anchors: readonly number[], height: number): QuireKitCommentPageCard[] {
  return anchors.map(anchorTop => ({ anchorTop, cardHeight: height, expanded: false }));
}

/** @param items - Cards. @param selected - Selected index. @param rest - How far it moves. @returns Arrangement on a 1000 high page. */
function arrange(items: readonly QuireKitCommentPageCard[], selected?: number, rest: { readonly held?: boolean; readonly limit?: number } = {}): QuireKitCommentPageLayout {
  const list = items.map((card, index) => index === selected ? { ...card, expanded: true } : card);
  return layoutQuireCommentPage({ cards: list, pageTop: 0, pageBottom: 1000,
    selected: selected === undefined ? undefined : { index: selected, top: list[selected]!.anchorTop, ...rest } });
}

/** @param layout - Arrangement without hidden cards. @returns Tops in order. */
function tops(layout: QuireKitCommentPageLayout): readonly number[] {
  return layout.placements.flatMap(item => item.kind === "hidden" ? [] : [item.top]);
}

/** Checks bounds, spacing and counts. @param items - Cards. @param layout - Their crowded arrangement. */
function check(items: readonly QuireKitCommentPageCard[], layout: QuireKitCommentPageLayout): void {
  const boxes = [
    ...layout.placements.flatMap((item, index) => item.kind === "hidden" ? []
      : [[item.top, item.top + (item.kind === "card" ? items[index]!.cardHeight : quireCommentRowHeight)] as const]),
    ...layout.marks.map(mark => [mark.top, mark.top + quireCommentRowHeight] as const)
  ].sort((left, right) => left[0] - right[0]);
  expect(boxes[0]![0]).toBeGreaterThanOrEqual(0);
  expect(boxes.at(-1)![1]).toBeLessThanOrEqual(1000.01);
  boxes.slice(1).forEach((box, index) => expect(box[0] - boxes[index]![1]).toBeGreaterThanOrEqual(5.99));
  expect(layout.marks.reduce((sum, mark) => sum + mark.count, 0))
    .toBe(layout.placements.filter(item => item.kind === "hidden").length);
}
