import { describe, expect, it } from "vitest";
import type { QuireMeasuredContainer } from "../container";
import type { QuirePageGeometry } from "../geometry";
import { driveQuireMeasuredContainerPages } from "../page-driver";

/** Page geometry with a 100px body and 120px pages stacked without a gap. */
const pageGeometry: QuirePageGeometry = {
  pageRect: { x: 0, y: 0, width: 100, height: 120 },
  bodyRect: { x: 0, y: 10, width: 100, height: 100 }
};

/**
 * Builds two indivisible 10px items; the first forces a page break before itself.
 *
 * @returns Measured container whose first item carries `breakBefore: "page"`.
 */
function breakFirstContainer(): QuireMeasuredContainer {
  return {
    id: "body",
    range: { from: 1, to: 5 },
    items: [
      { id: "title", range: { from: 1, to: 3 }, flowTop: 0, flowBottom: 10, height: 10, canSplit: false, breakBefore: "page" },
      { id: "body", range: { from: 3, to: 5 }, flowTop: 10, flowBottom: 20, height: 10, canSplit: false }
    ]
  };
}

describe("driveQuireMeasuredContainerPages on a continuing first page", () => {
  it("moves a leading page break off a first page shared with earlier content", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: breakFirstContainer(),
      pageGeometry: { ...pageGeometry, firstPageBodyTop: 60 }
    });

    expect(fragments.map(page => [page.pageIndex, page.range])).toEqual([
      [0, { from: 1, to: 1 }],
      [1, { from: 1, to: 5 }]
    ]);
  });

  it("does not add a blank page for a leading break at a real page top", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: breakFirstContainer(),
      pageGeometry
    });

    expect(fragments.map(page => [page.pageIndex, page.range])).toEqual([[0, { from: 1, to: 5 }]]);
  });
});
