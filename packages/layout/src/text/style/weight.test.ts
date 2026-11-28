import { describe, expect, it } from "vitest";
import { applyQuireFontFaceWeight, resolveQuireBolderFontWeight } from "./weight";
import { applyQuireComplexScriptEmphasis } from "../fonts";

describe("font face weights", () => {
  it("installs the face weight into an unweighted shorthand", () => {
    expect(applyQuireFontFaceWeight(`16px "Noto Sans SC Light", "Noto Sans SC"`, 300))
      .toBe(`300 16px "Noto Sans SC Light", "Noto Sans SC"`);
    expect(applyQuireFontFaceWeight(`normal 16px X`, 900)).toBe("900 16px X");
  });

  it("makes a bold run one step bolder than the face", () => {
    expect(applyQuireFontFaceWeight("bold 16px X", 300)).toBe("16px X");
    expect(applyQuireFontFaceWeight("bold 16px X", 500)).toBe("700 16px X");
    expect(applyQuireFontFaceWeight("bold 16px X", 600)).toBe("900 16px X");
    expect(applyQuireFontFaceWeight("bold 16px X", 900)).toBe("900 16px X");
  });

  it("keeps posture and caps tokens", () => {
    expect(applyQuireFontFaceWeight("italic small-caps bold 18.5px/1.2 X", 500))
      .toBe("italic small-caps 700 18.5px/1.2 X");
  });

  it("leaves a regular face and a sizeless font unchanged", () => {
    expect(applyQuireFontFaceWeight("bold 16px X", 400)).toBe("bold 16px X");
    expect(applyQuireFontFaceWeight("16px X", 400)).toBe("16px X");
    expect(applyQuireFontFaceWeight("X", 300)).toBe("X");
  });

  it("recomputes a complex-script emphasis from the face weight", () => {
    expect(applyQuireComplexScriptEmphasis("300 16px X", { fontWeight: "bold" }, 300)).toBe("16px X");
    expect(applyQuireComplexScriptEmphasis("700 16px X", { fontWeight: "normal" }, 500)).toBe("500 16px X");
    expect(applyQuireComplexScriptEmphasis("bold 16px X", { fontWeight: "bold" })).toBe("bold 16px X");
  });

  it("reads the face weight from the shorthand when the caller does not pass one", () => {
    expect(applyQuireComplexScriptEmphasis("300 16px X", { fontWeight: "normal" })).toBe("300 16px X");
    expect(applyQuireComplexScriptEmphasis("600 16px X", { fontWeight: "bold" })).toBe("900 16px X");
  });

  it.each([[100, 400], [300, 400], [400, 700], [500, 700], [600, 900], [800, 900], [900, 900]])(
    "resolves bolder(%i) as %i", (weight, bolder) => {
      expect(resolveQuireBolderFontWeight(weight)).toBe(bolder);
    }
  );
});
