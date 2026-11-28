import { describe, expect, it } from "vitest";
import { expandClassicMountedFontWeights } from "./weights";

describe("Classic mounted font weights", () => {
  it("lists each non-regular, non-bold weight as a face name after its family", () => {
    expect(expandClassicMountedFontWeights([
      { family: "Noto Serif SC", displayName: "Noto 宋体", weights: { kind: "discrete", values: [200, 300, 400, 500, 600, 700, 800, 900] } },
      { family: "Carlito", weights: { kind: "discrete", values: [400, 700] } }
    ], "zh-CN")).toEqual([
      { family: "Noto Serif SC", displayName: "Noto 宋体", weights: { kind: "discrete", values: [200, 300, 400, 500, 600, 700, 800, 900] } },
      { family: "Noto Serif SC ExtraLight", displayName: "Noto 宋体 特细" },
      { family: "Noto Serif SC Light", displayName: "Noto 宋体 细体" },
      { family: "Noto Serif SC Medium", displayName: "Noto 宋体 中粗" },
      { family: "Noto Serif SC SemiBold", displayName: "Noto 宋体 半粗" },
      { family: "Noto Serif SC ExtraBold", displayName: "Noto 宋体 超粗" },
      { family: "Noto Serif SC Black", displayName: "Noto 宋体 特粗" },
      { family: "Carlito", weights: { kind: "discrete", values: [400, 700] } }
    ]);
  });

  it("names variable-range weights in English without a display name", () => {
    expect(expandClassicMountedFontWeights([
      { family: "Mono", weights: { kind: "range", min: 250, max: 600 } }
    ], "en").map((entry) => [entry.family, entry.displayName])).toEqual([
      ["Mono", undefined],
      ["Mono Light", "Mono Light"],
      ["Mono Medium", "Mono Medium"],
      ["Mono SemiBold", "Mono SemiBold"]
    ]);
  });

  it("keeps families without declared weights unchanged", () => {
    const families = [{ family: "Plain" }];
    expect(expandClassicMountedFontWeights(families, "zh-CN")).toEqual(families);
  });
});
