import { describe, expect, it, vi } from "vitest";
import { measureQuireNaturalLineExtents } from "./line/metrics";

/** @param text - Run text. @param font - Its font. @returns Minimal inline run. */
const run = (text: string, font: string) => ({ text, font, marks: [], range: { from: 1, to: 1 + text.length } });

describe("natural single-line extents", () => {
  it("unites the faces each script paints, with their line gaps around them", () => {
    const measureText = vi.fn((text: string) => text === "聘"
      ? { width: 16, ascent: 15, descent: 5, lineHeight: 24 }
      : { width: 8, ascent: 12, descent: 4, lineHeight: 18 });
    expect(measureQuireNaturalLineExtents({ runs: [run("A聘用", "16px fallback")], fallbackFont: "16px fallback", textMeasurer: { measureText } }))
      .toEqual({ ascent: 17, descent: 7 });
    expect(measureText.mock.calls.map(([text]) => text)).toEqual(["Hg", "聘"]);
  });

  it("hands the document rule the unrounded face, its gap and the grid", () => {
    const fontLineExtents = vi.fn((_font: string, face: { ascent: number; descent: number; lineGap: number }) => ({ ascent: face.ascent + face.lineGap, descent: face.descent }));
    const measureText = () => ({ width: 8, ascent: 12, descent: 3, lineHeight: 15, face: { ascent: 12.25, descent: 2.75, lineHeight: 15.5 } });
    expect(measureQuireNaturalLineExtents({ runs: [run("A", "13px Arial")], fallbackFont: "13px Arial", textMeasurer: { measureText }, fontLineExtents, onGrid: true }))
      .toEqual({ ascent: 12.75, descent: 2.75 });
    expect(fontLineExtents).toHaveBeenCalledWith("13px Arial", { ascent: 12.25, descent: 2.75, lineGap: 0.5 }, true, "Hg");
  });

  it("uses the fallback font for a line without visible runs, and the font size without host metrics", () => {
    const measureText = vi.fn((_text: string, _font: string) => ({ width: 8 }));
    const extents = measureQuireNaturalLineExtents({ runs: [{ ...run("A", "30px Arial"), hiddenText: "collapsed" }], fallbackFont: "14px Arial", fallbackText: "字", textMeasurer: { measureText } });
    expect(measureText.mock.calls).toEqual([["字", "14px Arial"]]);
    expect(extents.ascent + extents.descent).toBe(14);
  });
});
