import { describe, expect, it } from "vitest";
import { readTextEffect, resolveTextEffectCanvasStyle } from "./value";

describe("text effect value", () => {
  it("projects points to CSS pixels and opacity into colors", () => {
    const effect = readTextEffect({
      fill: { type: "gradient", path: "circle", angle: 0, scaled: false, stops: [{ position: 0, color: "#FFC000", opacity: 0.5 }] },
      outline: { width: 0.75, color: "#404040", opacity: 1 },
      shadow: { color: "#000000", opacity: 0.6, blur: 3, distance: 1.5, direction: 45 }
    });
    expect(resolveTextEffectCanvasStyle(effect!)).toEqual({
      fill: { kind: "gradient", shape: "radial", angle: 0, stops: [{ position: 0, color: "rgba(255, 192, 0, 0.5)" }] },
      outline: { color: "#404040", width: 1 },
      shadow: { color: "rgba(0, 0, 0, 0.6)", blur: 4, distance: 2, direction: 45 }
    });
  });

  it("rejects malformed parts and removes an outline without fill", () => {
    expect(readTextEffect({ fill: { type: "gradient", path: "linear", angle: 90, scaled: false, stops: [] } })).toBeUndefined();
    expect(readTextEffect({})).toBeUndefined();
    expect(resolveTextEffectCanvasStyle({ outline: { width: 1, color: null, opacity: 1 } })).toEqual({ outline: null });
  });
});
