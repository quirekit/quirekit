import { describe, expect, it } from "vitest";
import { resolveQuireLineGridBox } from "./line/grid";

const pitch = 20.8;

describe("resolveQuireLineGridBox", () => {
  it("allocates whole pitches for single spacing", () => {
    const box = resolveQuireLineGridBox({ pitch, contentExtent: 18, contentBaseline: 14, spacing: null });
    expect(box.lineHeight).toBeCloseTo(20.8);
    expect(box.baselineOffset).toBeCloseTo(15.4);
    expect(box.lineHeightStep).toBe(pitch);
    expect(resolveQuireLineGridBox({ pitch, contentExtent: 30, contentBaseline: 24, spacing: null }).lineHeight)
      .toBeCloseTo(41.6);
  });

  it("scales the pitch for multiple spacing, keeping whole pitches as the step for taller content", () => {
    const box = resolveQuireLineGridBox({ pitch, contentExtent: 18, contentBaseline: 14, spacing: { mode: "multiple", value: 1.5 } });
    expect(box.lineHeight).toBeCloseTo(31.2);
    expect(box.baselineOffset).toBeCloseTo(14 + (31.2 - 18) / 2);
    expect(box.lineHeightStep).toBe(pitch);
    expect(resolveQuireLineGridBox({ pitch, contentExtent: 30, contentBaseline: 24, spacing: { mode: "multiple", value: 2.5 } }).lineHeight)
      .toBeCloseTo(52);
    expect(resolveQuireLineGridBox({ pitch, contentExtent: 30, contentBaseline: 24, spacing: { mode: "multiple", value: 1 } }).lineHeight)
      .toBeCloseTo(41.6);
  });

  it("raises the grid line to an at-least height with the extra space above the text", () => {
    const box = resolveQuireLineGridBox({ pitch, contentExtent: 18, contentBaseline: 14, spacing: { mode: "at-least", value: 26 } });
    expect(box.lineHeight).toBe(26);
    expect(box.baselineOffset).toBeCloseTo(15.4 + 26 - 20.8);
    expect(box.lineHeightStep).toBeUndefined();
    expect(resolveQuireLineGridBox({ pitch, contentExtent: 18, contentBaseline: 14, spacing: { mode: "at-least", value: 10 } }).lineHeight)
      .toBe(20.8);
  });
});
