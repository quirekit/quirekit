import { describe, expect, it } from "vitest";
import { applyWordArtPreset, readWordArtPreset, wordArtPresets } from "./word-art";

describe("WordArt presets", () => {
  it("replaces one part and keeps the others", () => {
    const effect = applyWordArtPreset({ outline: wordArtPresets.outline.thin }, "fill", "sunset");
    expect(effect).toEqual({ outline: wordArtPresets.outline.thin, fill: wordArtPresets.fill.sunset });
    expect(applyWordArtPreset(effect, "fill", "plain")).toEqual({ outline: wordArtPresets.outline.thin });
    expect(applyWordArtPreset({ shadow: wordArtPresets.shadow.soft }, "shadow", "plain")).toBeNull();
  });

  it("names matching, absent, imported and mixed parts", () => {
    expect(readWordArtPreset({ fill: wordArtPresets.fill.ocean }, "fill")).toBe("ocean");
    expect(readWordArtPreset(null, "shadow")).toBe("plain");
    expect(readWordArtPreset({ outline: { width: 2, color: "#FF0000", opacity: 1 } }, "outline")).toBe("custom");
    expect(readWordArtPreset(undefined, "fill")).toBeUndefined();
  });
});
