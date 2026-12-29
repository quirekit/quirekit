import { expect, it } from "vitest";
import type { QuireTextFragment, QuireTextPaintEffect } from "../types";
import { resolveTextGradientBox } from "./gradient-box";

/** @param angle - Angle that tells effects apart. @returns Gradient text effect. */
const gradient = (angle: number): QuireTextPaintEffect => ({ fill: { kind: "gradient", shape: "linear", angle, stops: [{ position: 0, color: "#ffffff" }, { position: 1, color: "#000000" }] } });

/** @param x - Left edge. @param baseline - Baseline. @param textEffect - Effect. @returns Fragment forty pixels wide. */
function fragment(x: number, baseline: number, textEffect?: QuireTextPaintEffect): QuireTextFragment {
  return { id: `${x}`, text: "ab", range: { from: x, to: x + 2 }, rect: { x, y: baseline - 20, width: 40, height: 30 }, font: "16px Arial",
    lineHeight: 30, baseline, runAscent: 12, runDescent: 4, caretStops: [], ...(textEffect ? { textEffect } : {}) };
}

it("spreads one gradient over touching fragments of a line with the same effect", () => {
  const fragments = [fragment(0, 20, gradient(90)), fragment(40, 20, gradient(90)), fragment(80, 20, gradient(45)), fragment(120, 20), fragment(0, 50, gradient(90))];
  const shared = resolveTextGradientBox(fragments, 0);
  expect(shared).toMatchObject({ x: 0, width: 80 });
  expect(resolveTextGradientBox(fragments, 1)).toEqual(shared);
  expect(resolveTextGradientBox(fragments, 2)).toMatchObject({ x: 80, width: 40 });
  expect(resolveTextGradientBox(fragments, 3)).toBeUndefined();
  expect(resolveTextGradientBox(fragments, 4)).toMatchObject({ x: 0, width: 40 });
});
