import { describe, expect, it } from "vitest";
import { findQuireSourceFlowPage } from "./lookup";
import { createQuireOrderedLineClips, createQuireProjectionLineClip, doesQuireRectFitProjectionFlow } from "./line-clips";
import type { QuireSourceFlowProjection } from "./types";

/** Page edge measured in the edited document, and the same line top after a whole-paragraph shift. */
const edge = 2050.4729927580297;
const shiftedLineTop = 2050.4729927580292;

describe("page line clips", () => {
  it("gives a line whose top rounds below the page edge to the next page", () => {
    const [first, second] = [createProjection(1432.6, edge), createProjection(edge, 2923)];
    expect(shiftedLineTop).toBeLessThan(edge);
    expect(owners(shiftedLineTop, [first, second])).toEqual([1]);
    expect(owners(edge, [first, second])).toEqual([1]);
    expect(owners(2050.4729927580301, [first, second])).toEqual([1]);
  });

  it("keeps the last line of a page, even a one-pixel line, on that page", () => {
    const pages = [createProjection(0, 900), createProjection(900, 1800)];
    expect(owners(899, pages)).toEqual([0]);
    expect(owners(899.99, pages)).toEqual([0]);
    expect(owners(0, pages)).toEqual([0]);
    expect(owners(1799, pages)).toEqual([1]);
    expect(owners(1800, pages)).toEqual([]);
  });

  it("agrees with the page lookup by line top", () => {
    const pages = [createProjection(1432.6, edge), createProjection(edge, 2923)];
    const bands = [{ from: 1432.6, to: edge, pageIndex: 0 }, { from: edge, to: 2923, pageIndex: 1 }];
    for (const y of [1432.6, 2049, shiftedLineTop, edge, 2100]) {
      expect(owners(y, pages)).toEqual([findQuireSourceFlowPage(bands, y)]);
    }
  });

  it("keeps the ordered pass when neighbouring edges differ only by rounding", () => {
    expect(createQuireOrderedLineClips([createProjection(0, edge), createProjection(shiftedLineTop, 2923)])).toHaveLength(2);
    expect(createQuireOrderedLineClips([createProjection(0, 900), createProjection(880, 1800)])).toBeUndefined();
  });

  it("moves a block as a whole when it misses the page edge only by rounding", () => {
    const page = createProjection(edge, 2923);
    expect(doesQuireRectFitProjectionFlow({ y: shiftedLineTop, height: 40 }, page)).toBe(true);
    expect(doesQuireRectFitProjectionFlow({ y: edge - 1, height: 40 }, page)).toBe(false);
    expect(doesQuireRectFitProjectionFlow({ y: 2900, height: 24 }, page)).toBe(false);
  });
});

/**
 * @param y - Line top in source flow.
 * @param pages - Page projections.
 * @returns Every page that would draw the line.
 */
function owners(y: number, pages: readonly QuireSourceFlowProjection[]): number[] {
  return pages.flatMap((page, index) => {
    const clip = createQuireProjectionLineClip(page);
    return y >= clip.top && y < clip.bottom ? [index] : [];
  });
}

/**
 * @param top - First source-flow position of the page.
 * @param bottom - Source-flow position after the page.
 * @returns Page projection with a measured band.
 */
function createProjection(top: number, bottom: number): QuireSourceFlowProjection {
  return { dx: 0, dy: 0, page: { rect: { x: 0, y: 0, width: 500, height: bottom - top }, sourceFlowY: top, sourceFlowHeight: bottom - top } };
}
