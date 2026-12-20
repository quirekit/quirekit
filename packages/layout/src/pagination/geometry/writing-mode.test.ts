import { describe, expect, it } from "vitest";
import { doesQuireRectIntersectAny } from "@quirekit/renderer";
import { addQuirePageTurnClipRects } from "./writing-mode";

// A4 portrait with 96px margins: the physical body is 602 × 931, the logical body 931 × 602.
const page = { pageRect: { x: 0, y: 0, width: 794, height: 1123 },
  bodyRect: { x: 96, y: 96, width: 931, height: 602 }, writingMode: "vertical-rl" as const };

describe("vertical page clip window", () => {
  it("keeps the end of a left column visible through a narrow window", () => {
    // The left part of the page is on screen; the column's last character lies far down the logical line.
    const window = [{ x: 0, y: 0, width: 500, height: 1123 }];
    const lastCharacter = { x: 855, y: 600, width: 16, height: 30 };
    expect(doesQuireRectIntersectAny(lastCharacter, window)).toBe(false);
    expect(doesQuireRectIntersectAny(lastCharacter, addQuirePageTurnClipRects(window, [page])!)).toBe(true);
  });

  it("leaves the window of horizontal pages and of unclipped snapshots alone", () => {
    const window = [{ x: 0, y: 0, width: 500, height: 1123 }];
    const { writingMode: _, ...horizontal } = page;
    expect(addQuirePageTurnClipRects(window, [horizontal])).toBe(window);
    expect(addQuirePageTurnClipRects(undefined, [page])).toBeUndefined();
  });
});
