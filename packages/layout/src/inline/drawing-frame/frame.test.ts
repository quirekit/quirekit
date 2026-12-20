import { describe, expect, it } from "vitest";
import { resolveQuireInlineDrawingFrame } from "./frame";

const still = { rotation: 0, flipHorizontal: false, flipVertical: false };

describe("resolveQuireInlineDrawingFrame", () => {
  it("leaves an unturned drawing in its occupied box", () => {
    expect(resolveQuireInlineDrawingFrame({ width: 40, height: 30 }, { width: 40, height: 30 }, still)).toEqual({});
  });

  it("centres a quarter-turned frame in its swapped box, which its turned paint exactly fills", () => {
    const result = resolveQuireInlineDrawingFrame({ width: 85, height: 113.4 }, { width: 113.4, height: 85 },
      { rotation: 90, flipHorizontal: true, flipVertical: false });
    expect(result.frame).toEqual({ x: (85 - 113.4) / 2, y: (113.4 - 85) / 2, width: 113.4, height: 85 });
    expect(result.imageTransform).toEqual({ rotation: 90, flipHorizontal: true, flipVertical: false });
    expect(result.overflow?.top).toBeCloseTo((113.4 - 85) / 2, 9);
    expect(result.overflow?.bottom).toBeCloseTo((113.4 - 85) / 2, 9);
    expect(result.overflow?.left).toBe(0);
  });

  it("reports the turned corners beyond an unswapped frame", () => {
    const result = resolveQuireInlineDrawingFrame({ width: 100, height: 50 }, { width: 100, height: 50 }, { ...still, rotation: 30 });
    expect(result.frame).toBeUndefined();
    const outer = { width: 100 * Math.cos(Math.PI / 6) + 50 * Math.sin(Math.PI / 6), height: 100 * Math.sin(Math.PI / 6) + 50 * Math.cos(Math.PI / 6) };
    expect(result.overflow?.left).toBeCloseTo((outer.width - 100) / 2, 6);
    expect(result.overflow?.top).toBeCloseTo((outer.height - 50) / 2, 6);
  });
});
