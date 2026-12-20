import { describe, expect, it } from "vitest";
import { resolveQuireWritingModeFrame } from "../../writing-mode/frame";
import { mapQuirePageTurnPoint, turnQuirePageAnswerRects, turnQuirePageArrowKey } from "./page-turn";
import { resolveQuirePageTurnPages } from "./upright";

/** A vertical text box: its story is laid out in a 200 × 100 frame and painted turned into a 100 × 200 box. */
const toPhysical = resolveQuireWritingModeFrame({ x: 50, y: 50, width: 100, height: 200 }, "vertical-rl").toPhysical;
const story = { rect: { x: 50, y: 50, width: 200, height: 100 }, range: { from: 100, to: 130 }, paintTransform: toPhysical };
const page = { pageIndex: 0, pageRect: { x: 0, y: 0, width: 600, height: 800 }, bodyRect: { x: 40, y: 40, width: 520, height: 720 } };

/** @param selection - Current selection. @returns Snapshot holding the story. */
function snapshot(selection: { from: number; to: number }) {
  return { pages: [page], root: { children: [story] }, state: { pm: { selection } } };
}

describe("turned stories", () => {
  it("reaches the text of the story the selection is in", () => {
    const pages = resolveQuirePageTurnPages(snapshot({ from: 110, to: 110 }));
    // The first column runs down the box's right edge: physical (140, 60) is near the start of the first line.
    const point = mapQuirePageTurnPoint(pages, { x: 140, y: 60 });
    expect(point.x).toBeCloseTo(60);
    expect(point.y).toBeCloseTo(60);
  });

  it("keeps points physical on a story the selection is not in, unless entering it", () => {
    const pages = resolveQuirePageTurnPages(snapshot({ from: 5, to: 5 }));
    expect(mapQuirePageTurnPoint(pages, { x: 140, y: 60 })).toEqual({ x: 140, y: 60 });
    expect(mapQuirePageTurnPoint(pages, { x: 140, y: 60 }, true).y).toBeCloseTo(60);
  });

  it("turns answer rectangles of story positions only", () => {
    const pages = resolveQuirePageTurnPages(snapshot({ from: 110, to: 110 }));
    const caret = turnQuirePageAnswerRects(pages, { rect: { x: 80, y: 60, width: 1, height: 20 } }, 110).rect;
    expect(caret.width).toBeCloseTo(20);
    expect(caret.height).toBeCloseTo(1);
    expect(turnQuirePageAnswerRects(pages, { rect: { x: 80, y: 60, width: 1, height: 20 } }, 5).rect.width).toBe(1);
  });

  it("moves arrow keys along the story's columns", () => {
    const pages = resolveQuirePageTurnPages(snapshot({ from: 110, to: 110 }));
    expect(["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].map((key) => turnQuirePageArrowKey(() => pages as never, 110, key)))
      .toEqual(["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"]);
    expect(turnQuirePageArrowKey(() => pages as never, 5, "ArrowDown")).toBe("ArrowDown");
  });
});
