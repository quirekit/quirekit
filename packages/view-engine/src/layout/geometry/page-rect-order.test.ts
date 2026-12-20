import { doQuireRectsIntersect, type QuireRect } from "@quirekit/renderer";
import { describe, expect, it } from "vitest";
import { resolveQuireDisplayOwnerPageIndexes } from "../../display-ownership/identity";
import { createQuireLayoutInteractionQueryIndex } from "../query-index/create";
import type { QuireLayoutNode, QuireLayoutPage } from "../types";
import { findQuirePageCandidateEnd, findQuirePageCandidateStart } from "@quirekit/layout/pagination";

/** Page size and gap of the fixtures. */
const page = { width: 200, height: 300, gap: 20 };

/**
 * @param count - Number of pages.
 * @param perRow - Pages laid out side by side in each row.
 * @returns Pages in reading order.
 */
function createPages(count: number, perRow = 1): QuireLayoutPage[] {
  return Array.from({ length: count }, (_, pageIndex) => ({
    pageIndex,
    pageRect: {
      x: (pageIndex % perRow) * (page.width + page.gap),
      y: Math.floor(pageIndex / perRow) * (page.height + page.gap),
      width: page.width,
      height: page.height
    }
  }) as QuireLayoutPage);
}

/**
 * @param seed - Generator state.
 * @returns Deterministic generator of numbers in [0, 1).
 */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/**
 * @param pages - Pages the rectangles are spread over.
 * @param count - Number of rectangles.
 * @returns Rectangles of mixed sizes, some empty, some outside every page.
 */
function createRects(pages: readonly QuireLayoutPage[], count: number): QuireRect[] {
  const random = createRandom(7);
  const extent = Math.max(...pages.map(item => item.pageRect.y + item.pageRect.height));
  return Array.from({ length: count }, (_, index) => ({
    x: random() * 500 - 50,
    y: random() * (extent + 400) - 200,
    width: index % 9 === 0 ? 0 : random() * 300,
    height: index % 11 === 0 ? 0 : random() * 900
  }));
}

describe("page candidates by vertical extent", () => {
  const arrangements = {
    stacked: createPages(60),
    rows: createPages(60, 3),
    shuffled: createPages(60).reverse().map((_, index, all) => all[(index * 7) % all.length]!)
  };

  for (const [name, pages] of Object.entries(arrangements)) {
    it(`lists the same owner pages as testing every page: ${name}`, () => {
      for (const rect of createRects(pages, 300)) {
        expect(resolveQuireDisplayOwnerPageIndexes(rect, pages)).toEqual(
          pages.filter(item => doQuireRectsIntersect(rect, item.pageRect)).map(item => item.pageIndex)
        );
      }
    });

    it(`fills the same query buckets as filtering every entry per page: ${name}`, () => {
      const children = createRects(pages, 120).map((rect, index): QuireLayoutNode => ({
        id: `node-${index}`, kind: "block", range: { from: index, to: index + 1 }, rect
      }));
      const root: QuireLayoutNode = {
        id: "root", kind: "block", range: { from: 0, to: children.length }, rect: { x: 0, y: 0, width: 1, height: 1 }, children
      };
      const index = createQuireLayoutInteractionQueryIndex({ root, pages })!;
      expect(index.buckets.map(bucket => bucket.pageIndex)).toEqual(pages.map(item => item.pageIndex));
      expect(index.buckets.map(bucket => bucket.entryIndexes)).toEqual(pages.map(item =>
        children.flatMap((child, order) => doQuireRectsIntersect(child.rect, item.pageRect) ? [order] : [])));
    });
  }

  it("reads a number of pages that grows with the logarithm of the page count", () => {
    const rect = { x: 10, y: 3 * (page.height + page.gap) + 40, width: 50, height: 500 };
    const reads = [50, 5000].map((count) => {
      let read = 0;
      const pages = createPages(count).map(item => Object.defineProperty({ pageIndex: item.pageIndex }, "pageRect", {
        get: () => { read += 1; return item.pageRect; }
      }) as QuireLayoutPage);
      // The first query of a list checks its order once.
      expect(resolveQuireDisplayOwnerPageIndexes(rect, pages)).toEqual([3, 4]);
      read = 0;
      expect(resolveQuireDisplayOwnerPageIndexes({ ...rect, y: rect.y + 1 }, pages)).toEqual([3, 4]);
      return read;
    });
    expect(reads[0]).toBeLessThanOrEqual(2 * Math.ceil(Math.log2(50)) + 6);
    expect(reads[1]).toBeLessThanOrEqual(2 * Math.ceil(Math.log2(5000)) + 6);
  });

  it("keeps every page a candidate for short lists, unordered lists and non-finite rectangles", () => {
    const rect = { x: 0, y: 700, width: 10, height: 10 };
    expect(findQuirePageCandidateStart(createPages(4), rect)).toBe(0);
    expect(findQuirePageCandidateEnd(createPages(4), rect)).toBe(4);
    expect(findQuirePageCandidateEnd(arrangements.shuffled, rect)).toBe(60);
    expect(findQuirePageCandidateStart(arrangements.stacked, { ...rect, y: Number.NaN })).toBe(0);
    expect(findQuirePageCandidateEnd(arrangements.stacked, { ...rect, height: Infinity })).toBe(60);
    expect(findQuirePageCandidateStart(arrangements.stacked, rect)).toBe(2);
    expect(findQuirePageCandidateEnd(arrangements.stacked, rect)).toBe(3);
  });
});
