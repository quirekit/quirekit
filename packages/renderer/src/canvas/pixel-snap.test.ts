import { describe, expect, it } from "vitest";
import { snapCanvasFillRect } from "./pixel-snap";
import type { Canvas2DRenderTarget } from "./types";

/**
 * Creates a target reporting one fixed transform.
 * @param matrix - Transform coefficients.
 * @returns Minimal canvas target.
 */
function targetWith(matrix: { a: number; b: number; c: number; d: number; e: number; f: number }): Canvas2DRenderTarget {
  return { getTransform: () => matrix } as unknown as Canvas2DRenderTarget;
}

describe("canvas fill alignment", () => {
  it("rounds adjacent fills to shared device pixel edges", () => {
    const target = targetWith({ a: 1.4, b: 0, c: 0, d: 1.4, e: 0, f: 0 });
    const left = snapCanvasFillRect(target, { x: 10.3, y: 5.2, width: 40.15, height: 12.6 });
    const right = snapCanvasFillRect(target, { x: 50.45, y: 5.2, width: 30, height: 12.6 });
    expect((left.x + left.width) * 1.4).toBeCloseTo(right.x * 1.4, 9);
    expect(Number.isInteger(Math.round(left.x * 1.4 * 1e9) / 1e9)).toBe(true);
    expect(Math.round(right.x * 1.4 * 1e9) / 1e9).toBe(71);
  });

  it("keeps thin fills and rotated transforms unchanged", () => {
    const thin = { x: 1.3, y: 2.3, width: 20, height: 0.5 };
    expect(snapCanvasFillRect(targetWith({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), thin)).toBe(thin);
    const rect = { x: 1.3, y: 2.3, width: 20, height: 20 };
    expect(snapCanvasFillRect(targetWith({ a: 0.8, b: 0.6, c: -0.6, d: 0.8, e: 0, f: 0 }), rect)).toBe(rect);
    expect(snapCanvasFillRect({} as Canvas2DRenderTarget, rect)).toBe(rect);
  });
});
