import { afterEach, expect, it, vi } from "vitest";
import type { QuireFacetedGradientPaint } from "../core/display-list";
import { translateQuireDisplayCommand } from "../widget/translate-command";
import { createCanvasGradient } from "./path-paint";
import type { Canvas2DRenderTarget } from "./types";

const gradient: QuireFacetedGradientPaint = { kind: "faceted", stops: [{ offset: 0, color: "#ffffff" }, { offset: 1, color: "#123456" }], facets: [
  { points: [{ x: 10, y: 10 }, { x: 0, y: 0 }, { x: 20, y: 0 }], from: { x: 10, y: 10 }, to: { x: 10, y: 0 } },
  { points: [{ x: 10, y: 10 }, { x: 20, y: 0 }, { x: 20, y: 20 }], from: { x: 10, y: 10 }, to: { x: 20, y: 10 } }
] };

afterEach(() => vi.unstubAllGlobals());

/** @returns Target that hands out patterns and the tiles they were made from. */
function createTarget() {
  const tiles: { width: number; height: number; modes: string[] }[] = [], setTransform = vi.fn();
  vi.stubGlobal("OffscreenCanvas", class {
    readonly modes: string[] = [];
    constructor(readonly width: number, readonly height: number) { tiles.push(this); }
    getContext() {
      const { modes } = this;
      return { setTransform() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, createLinearGradient: () => ({ addColorStop() {} }),
        fill() { modes.push((this as { globalCompositeOperation?: string }).globalCompositeOperation!); } };
    }
  });
  const target = { getTransform: () => ({ a: 2, b: 0, c: 0, d: 2, e: 7, f: 9 }), createPattern: vi.fn(() => ({ setTransform })) };
  return { target: target as unknown as Canvas2DRenderTarget, tiles, setTransform };
}

it("adds the pieces up on a tile in device pixels and places it over the gradient", () => {
  const { target, tiles, setTransform } = createTarget();
  expect(createCanvasGradient(target, gradient)).toBeDefined();
  expect(tiles).toEqual([expect.objectContaining({ width: 40, height: 40, modes: ["lighter", "lighter"] })]);
  expect(setTransform).toHaveBeenCalledWith({ a: 0.5, b: 0, c: 0, d: 0.5, e: 0, f: 0 });
  const moved = translateQuireDisplayCommand({ id: "a", kind: "path", rect: { x: 0, y: 0, width: 20, height: 20 }, segments: [], fillGradient: gradient }, 30, 5);
  createCanvasGradient(target, moved.kind === "path" ? moved.fillGradient : undefined);
  expect(tiles).toHaveLength(1);
  expect(setTransform).toHaveBeenLastCalledWith({ a: 0.5, b: 0, c: 0, d: 0.5, e: 30, f: 5 });
});

it("leaves the plain color without an offscreen canvas", () => {
  const { target } = createTarget();
  vi.stubGlobal("OffscreenCanvas", undefined);
  expect(createCanvasGradient(target, gradient)).toBeUndefined();
});
