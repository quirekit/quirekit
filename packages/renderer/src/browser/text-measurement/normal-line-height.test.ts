import { describe, expect, it } from "vitest";
import { readQuireNormalLineHeightSamples } from "./normal-line-height";

describe("normal line-height samples", () => {
  it("lists one probe glyph per script present in the text", () => {
    expect(readQuireNormalLineHeightSamples("季度")).toBe("田");
    expect(readQuireNormalLineHeightSamples("Total 2026")).toBe("Hg");
    expect(readQuireNormalLineHeightSamples("報告 カナ 한글")).toBe("田あ한Hg");
    expect(readQuireNormalLineHeightSamples("")).toBe("");
  });
});
