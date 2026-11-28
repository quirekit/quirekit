import { describe, expect, it } from "vitest";
import { resolveTextFontLineExtents, resolveTextLineBox } from "./index";

describe("text line box", () => {
  it("multiplies the text height and keeps the extra below the baseline", () => {
    const text = { ascent: 8, descent: 2 };
    expect(resolveTextLineBox(text, text, { mode: "multiple", value: 1.5 })).toEqual({ height: 15, ascent: 8, descent: 7 });
    expect(resolveTextLineBox(text, text, { mode: "multiple", value: 0.8 })).toEqual({ height: 8, ascent: 6, descent: 2 });
    expect(resolveTextLineBox(text, text, { mode: "at-least", value: 12 })).toEqual({ height: 12, ascent: 9, descent: 3 });
    expect(resolveTextLineBox({ ascent: 12, descent: 2 }, text, { mode: "multiple", value: 2 }).height).toBe(24);
  });

  it("takes the taller of the header box with its gap and the Windows box", () => {
    expect(resolveTextFontLineExtents({ unitsPerEm: 1000, ascent: 880, descent: -120, lineGap: 0, winAscent: 1160, winDescent: 288 }))
      .toEqual({ ascent: 0.88 + 0.224, descent: 0.12 + 0.224 });
    const serif = resolveTextFontLineExtents({ unitsPerEm: 1000, ascent: 1151, descent: -286, lineGap: 0, winAscent: 1151, winDescent: 286 });
    expect(serif.ascent + serif.descent).toBeCloseTo(1.437);
    expect(resolveTextFontLineExtents({ unitsPerEm: 2048, ascent: 1536, descent: -512, lineGap: 452 }).ascent).toBeCloseTo((1536 + 226) / 2048);
  });
});
