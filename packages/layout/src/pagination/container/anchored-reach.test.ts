import { describe, expect, it } from "vitest";
import { paginateQuireMeasuredContainer } from ".";
import type { QuireMeasuredContainer } from ".";

const container: QuireMeasuredContainer = {
  id: "body",
  range: { from: 0, to: 3 },
  items: [
    { id: "previous", range: { from: 0, to: 1 }, height: 20 },
    { id: "anchor-line", range: { from: 1, to: 2 }, height: 20, anchoredObjectReach: 50 },
    { id: "next", range: { from: 2, to: 3 }, height: 20 }
  ]
};

/**
 * @param holdsAnchoredObjects - Whether the fragment passes on items whose objects reach past it.
 * @returns Index where the next fragment resumes.
 */
function paginate(holdsAnchoredObjects: boolean): number {
  const result = paginateQuireMeasuredContainer({ container, startIndex: 0, availableHeight: 60, isPageTop: true,
    incomingEndInfo: { openMarks: [], openNodes: [] }, holdsAnchoredObjects });
  return result.kind === "backtrack" ? -1 : result.nextIndex;
}

describe("objects moving with a paragraph in columns", () => {
  it("passes the anchor line on when its object would reach past the column bottom", () => {
    expect(paginate(true)).toBe(1);
  });

  it("keeps the line where the fragment keeps objects inside itself", () => {
    expect(paginate(false)).toBe(3);
  });

  it("keeps the line at a fragment top, where moving on cannot help", () => {
    const result = paginateQuireMeasuredContainer({ container, startIndex: 1, availableHeight: 30, isPageTop: true,
      incomingEndInfo: { openMarks: [], openNodes: [] }, holdsAnchoredObjects: true });
    expect(result.kind === "backtrack" ? -1 : result.nextIndex).toBe(2);
  });
});
