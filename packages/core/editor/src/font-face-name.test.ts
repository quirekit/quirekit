import { describe, expect, it } from "vitest";
import { formatQuireFontFaceName, parseQuireFontFaceName } from "./font-face-name";

describe("font face names", () => {
  it.each([
    ["Noto Sans SC Thin", "Noto Sans SC", 100],
    ["Noto Sans SC ExtraLight", "Noto Sans SC", 200],
    ["Noto Sans SC Light", "Noto Sans SC", 300],
    ["Yu Gothic UI Semilight", "Yu Gothic UI", 300],
    ["MiSans Normal", "MiSans", 400],
    ["Franklin Gothic Book", "Franklin Gothic", 400],
    ["Heiti SC Medium", "Heiti SC", 500],
    ["Noto Sans SC SemiBold", "Noto Sans SC", 600],
    ["MiSans Demibold", "MiSans", 600],
    ["MiSans VF Bold", "MiSans VF", 700],
    ["Aptos ExtraBold", "Aptos", 800],
    ["Noto Serif SC Black", "Noto Serif SC", 900],
    ["MiSans Heavy", "MiSans", 900],
    ["Calibri Light", "Calibri", 300],
    ["等线 Light", "等线", 300],
    ["Arial Black", "Arial", 900]
  ])("reads %s as %s at weight %i", (name, family, weight) => {
    expect(parseQuireFontFaceName(name)).toEqual({ family, weight });
  });

  it("matches suffixes case-insensitively and keeps the base spelling", () => {
    expect(parseQuireFontFaceName("SONGTI SC BLACK")).toEqual({ family: "SONGTI SC", weight: 900 });
    expect(parseQuireFontFaceName("  Noto Sans SC light  ")).toEqual({ family: "Noto Sans SC", weight: 300 });
  });

  it("accepts spaced, hyphenated, and PostScript-style suffixes", () => {
    expect(parseQuireFontFaceName("Albertus Extra Bold")).toEqual({ family: "Albertus", weight: 800 });
    expect(parseQuireFontFaceName("Source Sans Semi-Bold")).toEqual({ family: "Source Sans", weight: 600 });
    expect(parseQuireFontFaceName("OpenSans-Semibold")).toEqual({ family: "OpenSans", weight: 600 });
    expect(parseQuireFontFaceName("Inter UltraBlack")).toEqual({ family: "Inter", weight: 900 });
  });

  it("leaves names without a weight suffix alone", () => {
    for (const name of ["Calibri", "Noto Sans SC", "宋体", "Lightfoot", "Black", "Light", "Bold", "", "  "]) {
      expect(parseQuireFontFaceName(name)).toBeNull();
    }
  });

  it("formats face names that parse back to the same family and weight", () => {
    for (const weight of [100, 200, 300, 500, 600, 800, 900]) {
      const name = formatQuireFontFaceName("Noto Sans SC", weight);
      expect(name).not.toBeNull();
      expect(parseQuireFontFaceName(name!)).toEqual({ family: "Noto Sans SC", weight });
    }
    expect(formatQuireFontFaceName("Noto Sans SC", 300)).toBe("Noto Sans SC Light");
    expect(formatQuireFontFaceName("Noto Sans SC", 400)).toBeNull();
    expect(formatQuireFontFaceName("Noto Sans SC", 700)).toBeNull();
    expect(formatQuireFontFaceName("Noto Sans SC", 450)).toBeNull();
  });

  it("ignores a weight word that is fused into the family name", () => {
    expect(parseQuireFontFaceName("Footlight")).toBeNull();
    expect(parseQuireFontFaceName("Blackadder ITC")).toBeNull();
  });
});
