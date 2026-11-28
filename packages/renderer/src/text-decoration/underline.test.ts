import { describe, expect, it } from "vitest";
import { resolveTextUnderlineGeometry, resolveTextWaveCurves } from "./underline";

describe("text underline geometry", () => {
  it("scales widths, offsets, double gaps and dash patterns from the glyph size", () => {
    expect(resolveTextUnderlineGeometry("none", 18, 1)).toBeUndefined();
    expect(resolveTextUnderlineGeometry("single", 36, 1)).toEqual({ unit: 2, width: 2, offset: 4, lines: 1, gap: 6 });
    expect(resolveTextUnderlineGeometry("dashLongHeavy", 18, 1)).toMatchObject({ width: 2, dash: [10, 3] });
    expect(resolveTextUnderlineGeometry("dotDotDash", 18, 1)!.dash).toEqual([6, 2, 1, 2, 1, 2]);
    expect(resolveTextUnderlineGeometry("wavyDouble", 18, 1)).toMatchObject({ lines: 2, gap: 4, wave: { amplitude: 1.5, step: 4 } });
    expect(resolveTextUnderlineGeometry("single", 2, 0.25)!.unit).toBe(0.25);
  });

  it("alternates wave controls and clamps the last segment", () => {
    expect(resolveTextWaveCurves(0, 10, 5, 1, 4)).toEqual([
      { control: { x: 2, y: 6 }, point: { x: 4, y: 5 } }, { control: { x: 6, y: 4 }, point: { x: 8, y: 5 } },
      { control: { x: 9, y: 6 }, point: { x: 10, y: 5 } }]);
  });
});
