import { describe, expect, it } from "vitest";
import { resolveQuireUprightCluster, resolveQuireVerticalOrientation } from "./orientation";

describe("vertical orientation", () => {
  it.each([
    ["A", "R"], ["7", "R"], ["汉", "U"], ["あ", "U"], ["ぁ", "Tu"], ["한", "U"],
    ["，", "Tu"], ["。", "Tu"], ["、", "Tu"], ["「", "Tr"], ["（", "Tr"], ["—", "R"], ["…", "R"],
    ["ー", "Tr"], ["Ａ", "U"], ["©", "U"], ["𠀀", "U"]
  ])("classifies %s as %s", (character, orientation) => {
    expect(resolveQuireVerticalOrientation(character.codePointAt(0)!)).toBe(orientation);
  });

  it("keeps ideographs upright and turns Latin text and brackets with the line", () => {
    expect(resolveQuireUprightCluster("教")).toEqual({ upright: true, text: "教" });
    expect(resolveQuireUprightCluster("A")).toEqual({ upright: false, text: "A" });
    expect(resolveQuireUprightCluster("《")).toEqual({ upright: false, text: "《" });
  });

  it("draws comma and full stop through their vertical presentation forms", () => {
    expect(resolveQuireUprightCluster("，")).toEqual({ upright: true, text: "︐" });
    expect(resolveQuireUprightCluster("。")).toEqual({ upright: true, text: "︒" });
  });
});
