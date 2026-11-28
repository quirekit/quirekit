import { describe, expect, it } from "vitest";
import { isEastAsianFamily, resolveWordFontLineExtents } from "./font-line-extents";

describe("Word East Asian single-line extents", () => {
  it("computes a known Chinese face in its design units the way Word truncates them", () => {
    // SimSun: 256 units per em; trunc(256 * 1.3) = 332 units per line, 74 below the baseline.
    const extents = resolveWordFontLineExtents("16px 宋体, SimSun, \"Noto Serif SC\", serif", { ascent: 14, descent: 2 });
    expect(extents?.ascent).toBeCloseTo(258 / 256 * 16);
    expect(extents?.descent).toBeCloseTo(74 / 256 * 16);
    // Browser metrics rounded to whole pixels do not affect a known face.
    expect(resolveWordFontLineExtents("bold 18.666667px SimSun", { ascent: 16, descent: 3 })?.descent)
      .toBeCloseTo(74 / 256 * 18.666667);
    const yahei = resolveWordFontLineExtents("16px 微软雅黑, sans-serif", { ascent: 17, descent: 5 });
    expect((yahei?.ascent ?? 0) + (yahei?.descent ?? 0)).toBeCloseTo(Math.trunc(2703 * 1.3) / 2048 * 16);
  });

  it("scales the measured box of other East Asian faces", () => {
    const extents = resolveWordFontLineExtents("16px \"Noto Serif SC\", serif", { ascent: 18, descent: 5 });
    expect(extents?.descent).toBeCloseTo(5 + 23 * 0.15);
    expect((extents?.ascent ?? 0) + (extents?.descent ?? 0)).toBeCloseTo(23 * 1.3);
  });

  it("reads the first family after weight, size and line-height tokens", () => {
    expect(resolveWordFontLineExtents("bold 21.333333px/1.2 \"Microsoft YaHei\", Arial", { ascent: 10, descent: 2 })).not.toBeNull();
    expect(resolveWordFontLineExtents("italic 16px Calibri, 等线, sans-serif", { ascent: 12, descent: 4 })).toBeNull();
    expect(resolveWordFontLineExtents("serif", { ascent: 12, descent: 4 })).toBeNull();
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
