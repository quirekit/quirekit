import { describe, expect, it } from "vitest";
import { resolveTextFontLineExtents, resolveTextLineBox } from "./index";

describe("text line box", () => {
  it("multiplies the text height and keeps the extra below the baseline", () => {
    const text = { ascent: 8, descent: 2 };
    expect(resolveTextLineBox(text, text, { mode: "multiple", value: 1.5 })).toEqual({ height: 15, ascent: 8, descent: 7 });
    expect(resolveTextLineBox(text, text, { mode: "multiple", value: 0.8 })).toEqual({ height: 8, ascent: 6, descent: 2 });
    expect(resolveTextLineBox(text, text, { mode: "at-least", value: 12 })).toEqual({ height: 12, ascent: 10, descent: 2 });
    expect(resolveTextLineBox({ ascent: 12, descent: 2 }, text, { mode: "multiple", value: 2 }).height).toBe(24);
  });

  it("places lines on a document grid", () => {
    const gridPitch = 20.8, text = { ascent: 14, descent: 4 }, tall = { ascent: 24, descent: 6 };
    const single = resolveTextLineBox(text, text, { mode: "multiple", value: 1, gridPitch });
    expect(single.height).toBe(gridPitch);
    expect(single.ascent).toBeCloseTo(14 + (gridPitch - 18) / 2);
    expect(resolveTextLineBox(tall, tall, { mode: "multiple", value: 1, gridPitch }).height).toBeCloseTo(2 * gridPitch);
    // A multiple scales the pitch, or falls back to whole pitches for content that outgrows it.
    expect(resolveTextLineBox(text, text, { mode: "multiple", value: 1.5, gridPitch }).height).toBeCloseTo(1.5 * gridPitch);
    expect(resolveTextLineBox(tall, tall, { mode: "multiple", value: 1.2, gridPitch }).height).toBeCloseTo(2 * gridPitch);
    // A minimum adds its extra space above the text.
    const least = resolveTextLineBox(text, text, { mode: "at-least", value: 26, gridPitch });
    expect(least.height).toBe(26);
    expect(least.ascent).toBeCloseTo(single.ascent + 26 - gridPitch);
    expect(resolveTextLineBox(text, text, { mode: "exact", value: 12, gridPitch }).height).toBe(12);
  });

  it("takes the taller of the header box with its gap and the Windows box", () => {
    expect(resolveTextFontLineExtents({ unitsPerEm: 1000, ascent: 880, descent: -120, lineGap: 0, winAscent: 1160, winDescent: 288 }))
      .toEqual({ ascent: 0.88 + 0.224, descent: 0.12 + 0.224 });
    const serif = resolveTextFontLineExtents({ unitsPerEm: 1000, ascent: 1151, descent: -286, lineGap: 0, winAscent: 1151, winDescent: 286 });
    expect(serif.ascent + serif.descent).toBeCloseTo(1.437);
    expect(resolveTextFontLineExtents({ unitsPerEm: 2048, ascent: 1536, descent: -512, lineGap: 452 }).ascent).toBeCloseTo((1536 + 226) / 2048);
  });
});
