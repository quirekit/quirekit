import { describe, expect, it } from "vitest";
import type { QuireMeasuredContainer } from "../container";
import { createQuirePaginationCheckpointStore } from "../cache";
import type { QuirePageGeometry } from "../geometry";
import { driveQuireMeasuredContainerPages } from "../page-driver";

/** Page geometry with a 25px body. */
const pageGeometry: QuirePageGeometry = {
  pageRect: { x: 0, y: 0, width: 100, height: 30 },
  bodyRect: { x: 0, y: 0, width: 100, height: 25 }
};

/**
 * @param heights - Item heights in flow order; every item covers one document position.
 * @returns Measured container of indivisible items.
 */
function container(heights: readonly number[]): QuireMeasuredContainer {
  let top = 0;
  return {
    id: "body",
    range: { from: 1, to: heights.length + 1 },
    items: heights.map((height, index) => {
      const item = { id: `item-${index}`, range: { from: index + 1, to: index + 2 }, flowTop: top, flowBottom: top + height, height, canSplit: false };
      top += height;
      return item;
    })
  };
}

/**
 * @param count - Number of 10px lines.
 * @param groups - Group of each line, in order.
 * @returns Measured container whose lines belong to the given paragraphs.
 */
function lines(count: number, groups: readonly string[]): QuireMeasuredContainer {
  const base = container(Array.from({ length: count }, () => 10));
  return { ...base, items: base.items.map((item, index) => ({ ...item, group: groups[index]! })) };
}

describe("prefix pages whose break depended on the first item behind them", () => {
  it("pulls an item that became short enough back onto the previous page", () => {
    const cache = createQuirePaginationCheckpointStore();
    const options = { pageGeometry, paginationCheckpointStore: cache, paginationGeometryKey: "fixture" };
    // Two items leave 5px on the first page; the third does not fit.
    const before = driveQuireMeasuredContainerPages({ ...options, container: container([10, 10, 10, 10]) });
    expect(before.fragments.map(page => [page.range.from, page.range.to])).toEqual([[1, 3], [3, 5]]);

    // The third item shrinks to 5px. The edit lies behind the first page, yet the page changes.
    const current = container([10, 10, 5, 10]);
    const fresh = driveQuireMeasuredContainerPages({ pageGeometry, container: current });
    const reused = driveQuireMeasuredContainerPages({ ...options, container: current, dirtyRange: { from: 3, to: 4 } });
    expect(fresh.fragments.map(page => [page.range.from, page.range.to])).toEqual([[1, 4], [4, 5]]);
    expect(reused.fragments).toEqual(fresh.fragments);
  });

  it("pulls a paragraph back once orphan control no longer keeps it off the page", () => {
    const cache = createQuirePaginationCheckpointStore();
    const options = { pageGeometry, widows: 2, orphans: 2, paginationCheckpointStore: cache, paginationGeometryKey: "fixture|2|2" };
    // One line of "a" leaves room for one more line, but "b" has two lines and may not leave an orphan.
    const before = driveQuireMeasuredContainerPages({ ...options, container: lines(5, ["a", "b", "b", "c", "c"]) });
    expect(before.fragments.map(page => [page.range.from, page.range.to])).toEqual([[1, 2], [2, 4], [4, 6]]);

    // "b" loses its second line; its only line now fits behind "a".
    const current = lines(4, ["a", "b", "c", "c"]);
    const fresh = driveQuireMeasuredContainerPages({ pageGeometry, widows: 2, orphans: 2, container: current });
    const reused = driveQuireMeasuredContainerPages({ ...options, container: current, dirtyRange: { from: 3, to: 3 } });
    expect(fresh.fragments.map(page => [page.range.from, page.range.to])).toEqual([[1, 3], [3, 5]]);
    expect(reused.fragments).toEqual(fresh.fragments);
  });

  it("keeps the page ahead of an edit that its break never read", () => {
    const cache = createQuirePaginationCheckpointStore();
    const options = { pageGeometry, paginationCheckpointStore: cache, paginationGeometryKey: "fixture" };
    driveQuireMeasuredContainerPages({ ...options, container: container([10, 10, 10, 10, 10, 10]) });
    // The fourth item changes; the first page only read the third.
    const current = container([10, 10, 10, 5, 10, 10]);
    const reused = driveQuireMeasuredContainerPages({ ...options, container: current, dirtyRange: { from: 4, to: 5 } });
    expect(reused.fragments).toEqual(driveQuireMeasuredContainerPages({ pageGeometry, container: current }).fragments);
    expect(cache.snapshot().prefixPagesReused).toBe(1);
  });
});
