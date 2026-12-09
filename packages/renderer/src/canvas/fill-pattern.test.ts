import { describe, expect, it } from "vitest";
import { createCanvas2DDrawSurface } from "./surface";
import type { Canvas2DRenderTarget } from "./types";

describe("canvas bitmap fill patterns", () => {
  it("falls back to the average fill when the target cannot create patterns", () => {
    const fills: unknown[] = [];
    const target = { fillStyle: "" } as unknown as Canvas2DRenderTarget;
    target.fillRect = (x, y, width, height) => { fills.push([target.fillStyle, x, y, width, height]); };
    createCanvas2DDrawSurface(target).fillRect({
      id: "cell", kind: "fill-rect", rect: { x: 1, y: 2, width: 10, height: 5 }, fillStyle: "#7F0080",
      pattern: { rows: [0xff, 0], cellSize: 0.5, foreground: "#FF0000", background: "#0000FF" }
    });
    expect(fills).toEqual([["#7F0080", 1, 2, 10, 5]]);
  });
});
