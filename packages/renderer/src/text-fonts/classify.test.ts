import { describe, expect, it } from "vitest";
import { classifyTextFontSlot, isTextFontContinuation } from "./classify";

describe("shared script font classification", () => {
  it.each(["中", "𠀀", "，", "Ａ", "あ", "한"])("classifies %s as East Asian", character => {
    expect(classifyTextFontSlot(character)).toBe("eastAsia");
  });
  it.each(["A", "é", " ", "1", ""])("retains Latin defaults for %s", character => {
    expect(classifyTextFontSlot(character)).toBe("latin");
  });
  it("preserves distinct complex scripts and continuation ownership", () => {
    expect(classifyTextFontSlot("ع")).toBe("complexScript");
    expect(classifyTextFontSlot("א")).toBe("complexScript");
    for (const character of ["\u0301", "\uFE00", "\u{E0100}", "\u200d"]) expect(isTextFontContinuation(character)).toBe(true);
    expect(isTextFontContinuation("A")).toBe(false);
  });
});
