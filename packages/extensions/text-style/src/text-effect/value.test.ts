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
      fill: { kind: "gradient", shape: "circle", angle: 0, stops: [{ position: 0, color: "rgba(255, 192, 0, 0.5)" }] },
      outline: { color: "#404040", width: 1 },
      shadow: { color: "rgba(0, 0, 0, 0.6)", blur: 4, distance: 2, direction: 45 }
    });
  });

  it("keeps where a gradient starts and the dash of an outline", () => {
    const effect = { fill: { type: "gradient", path: "rect", angle: 0, scaled: false, focus: { left: 0, top: 0, right: 1, bottom: 1 }, stops: [{ position: 0, color: "#FFC000", opacity: 1 }] },
      outline: { width: 1.5, color: "#404040", opacity: 1, dash: "sysDash" } };
    expect(readTextEffect(effect)).toEqual(effect);
    expect(resolveTextEffectCanvasStyle(readTextEffect(effect)!)).toMatchObject({ fill: { shape: "rect", focus: effect.fill.focus }, outline: { width: 2, dash: "sysDash" } });
    expect(readTextEffect({ outline: { ...effect.outline, dash: "wavy" } })).toBeUndefined();
    expect(readTextEffect({ fill: { ...effect.fill, focus: { left: 0 } } })).toBeUndefined();
  });

  it("rejects malformed parts and removes an outline without fill", () => {
    expect(readTextEffect({ fill: { type: "gradient", path: "linear", angle: 90, scaled: false, stops: [] } })).toBeUndefined();
    expect(readTextEffect({})).toBeUndefined();
    expect(resolveTextEffectCanvasStyle({ fill: { type: "solid", color: "#0000FF", opacity: 0.5 } }))
      .toEqual({ fill: { kind: "solid", color: "rgba(0, 0, 255, 0.5)" } });
    expect(resolveTextEffectCanvasStyle({ outline: { width: 1, color: null, opacity: 1 } })).toEqual({ outline: null });
  });
});
