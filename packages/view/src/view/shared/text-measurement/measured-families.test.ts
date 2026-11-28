import { describe, expect, it } from "vitest";
import { createMeasuredFontFamilies } from "./measured-families";

describe("measured font families", () => {
  it("reads every family of a measured shorthand, case-insensitively and unquoted", () => {
    const measured = createMeasuredFontFamilies();
    measured.note('600 16px/1.5 "Noto Sans SC SemiBold", "Noto Sans SC", ui-sans-serif');
    measured.note("italic bold 12pt Calibri, Carlito");
    for (const family of ["noto sans sc", '"Noto Sans SC SemiBold"', "Calibri", "carlito"]) {
      expect(measured.affects(family)).toBe(true);
    }
    expect(measured.affects("LXGW WenKai")).toBe(false);
  });

  it("treats every family as affected once a shorthand cannot be read", () => {
    const measured = createMeasuredFontFamilies();
    measured.note("caption");
    expect(measured.affects("LXGW WenKai")).toBe(true);
  });
});
