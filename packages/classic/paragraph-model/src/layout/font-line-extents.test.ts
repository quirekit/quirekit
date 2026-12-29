import { describe, expect, it } from "vitest";
import { isEastAsianFamily, resolveWordFontLineExtents, resolveWordSolidFontLineExtents } from "./font-line-extents";

/** @param font - CSS font. @param ascent - Measured ascent. @param descent - Measured descent. @returns Word's line off the grid. */
const extentsOf = (font: string, ascent: number, descent: number) => resolveWordFontLineExtents(font, { ascent, descent, lineGap: 0.5 }, false);

describe("Word East Asian single-line extents", () => {
  it("computes a known Chinese face in its design units the way Word truncates them", () => {
    // SimSun: 256 units per em; trunc(256 * 1.3) = 332 units per line, 74 below the baseline.
    const extents = extentsOf("16px 宋体, SimSun, \"Noto Serif SC\", serif", 14, 2);
    expect(extents?.ascent).toBeCloseTo(258 / 256 * 16);
    expect(extents?.descent).toBeCloseTo(74 / 256 * 16);
    // Browser metrics rounded to whole pixels do not affect a known face.
    expect(extentsOf("bold 18.666667px SimSun", 16, 3)?.descent)
      .toBeCloseTo(74 / 256 * 18.666667);
    const yahei = extentsOf("16px 微软雅黑, sans-serif", 17, 5);
    expect((yahei?.ascent ?? 0) + (yahei?.descent ?? 0)).toBeCloseTo(Math.trunc(2703 * 1.3) / 2048 * 16);
  });

  it("scales the measured box of other East Asian faces", () => {
    const extents = extentsOf("16px \"Noto Serif SC\", serif", 18, 5);
    expect(extents?.descent).toBeCloseTo(5 + 23 * 0.15);
    expect((extents?.ascent ?? 0) + (extents?.descent ?? 0)).toBeCloseTo(23 * 1.3);
  });

  it("reads the first family after weight, size and line-height tokens", () => {
    expect(extentsOf("bold 21.333333px/1.2 \"Microsoft YaHei\", Arial", 10, 2).ascent).toBeGreaterThan(20);
    const measured = { ascent: 12.5, descent: 4 };
    expect(extentsOf("italic 16px Calibri, 等线, sans-serif", 12, 4)).toEqual(measured);
    expect(extentsOf("serif", 12, 4)).toEqual(measured);
  });

  it("puts a Western face's line gap above the text, around it on a line grid, and nowhere in solid lines", () => {
    const face = { ascent: 12, descent: 4, lineGap: 2 };
    expect(resolveWordFontLineExtents("16px Arial", face, false)).toEqual({ ascent: 14, descent: 4 });
    expect(resolveWordFontLineExtents("16px Arial", face, true)).toEqual({ ascent: 13, descent: 5 });
    expect(resolveWordSolidFontLineExtents("16px Arial", face)).toEqual({ ascent: 12, descent: 4 });
    expect(resolveWordSolidFontLineExtents("16px SimSun", face)).toEqual(resolveWordFontLineExtents("16px SimSun", face, true));
  });

  it("gives Chinese text in a Western font the line of SimSun, whatever face the browser fell back to", () => {
    const face = { ascent: 17, descent: 5.4, lineGap: 0 };
    expect(resolveWordFontLineExtents("16px Calibri, Carlito", face, true, "正")).toEqual(extentsOf("16px SimSun", 1, 1));
    expect(resolveWordSolidFontLineExtents("16px Calibri, Carlito", face, false, "正")).toEqual(extentsOf("16px SimSun", 1, 1));
    expect(resolveWordFontLineExtents("16px Calibri, Carlito", face, true, "Hg")).toEqual({ ascent: 17, descent: 5.4 });
  });

  it("classifies East Asian families by script, region tag or known name", () => {
    for (const family of ["仿宋_GB2312", "等线", "SimHei", "DengXian Light", "Noto Serif SC", "Source Han Serif CN VF", "MS Mincho", "Malgun Gothic"]) {
      expect(isEastAsianFamily(family)).toBe(true);
    }
    for (const family of ["Calibri", "Times New Roman", "Arial", "Aptos", "Scandia"]) {
      expect(isEastAsianFamily(family)).toBe(false);
    }
  });
});
