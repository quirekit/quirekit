import { describe, expect, it } from "vitest";
import { paginateQuireMeasuredContainer } from ".";
import type { QuireMeasuredContainer, QuireMeasuredContainerItem } from ".";

describe("space items need below them when a page breaks after them", () => {
  it("moves an item to the next page when the space below it would not fit at the break", () => {
    // Rows of 20 with a 6px line hanging below the one that ends the page: 5 rows end at 100, the line needs 106.
    expect(paginate(rows(8, 6), 104)).toMatchObject({ nextIndex: 4 });
    expect(paginate(rows(8, 6), 106)).toMatchObject({ nextIndex: 5 });
    expect(paginate(rows(8, 0), 104)).toMatchObject({ nextIndex: 5 });
  });

  it("keeps an item whose space does not fit when the next item fits after it and can end the page", () => {
    const items = [...rows(4, 6), { id: "after", range: { from: 40, to: 41 }, height: 2 }];
    // Row 4 ends at 80 and needs 86 above a 84px page, but the 2px item after it ends the page at 82.
    expect(paginate(items, 84)).toMatchObject({ kind: "done", nextIndex: 5 });
  });

  it("does not hold back the last item of the container or the first item of a page", () => {
    expect(paginate(rows(5, 6), 100)).toMatchObject({ kind: "done", nextIndex: 5 });
    expect(paginate(rows(1, 30), 20)).toMatchObject({ kind: "done", nextIndex: 1 });
  });
});

/**
 * @param count - Rows. @param trailing - Space each row needs below it at a break.
 * @returns Rows of height 20.
 */
function rows(count: number, trailing: number): QuireMeasuredContainerItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `row-${index}`,
    range: { from: index * 10, to: index * 10 + 10 },
    height: 20,
    ...(trailing > 0 ? { pageBreakTrailing: trailing } : {})
  }));
}

/**
 * @param items - Items. @param availableHeight - Page height.
 * @returns First-page pagination result.
 */
function paginate(items: readonly QuireMeasuredContainerItem[], availableHeight: number) {
  const container: QuireMeasuredContainer = { id: "body", range: { from: 0, to: 1000 }, items };
  return paginateQuireMeasuredContainer({
    container,
    startIndex: 0,
    availableHeight,
    isPageTop: true,
    incomingEndInfo: { openNodes: [], openMarks: [] }
  });
}
