import { describe, expect, it } from "vitest";
import { resolveQuireMarkerVisualRuns } from "./marker-runs";

describe("generated marker bidirectional order", () => {
  it("keeps left-to-right runs as they are", () => {
    const runs = [{ text: "第", font: "East" }, { text: "1", font: "Latin" }];
    expect(resolveQuireMarkerVisualRuns(runs, "ltr")).toEqual(runs.map((run) => ({ ...run, direction: "ltr" })));
  });

  it("orders a number in a right-to-left paragraph with its trailing punctuation on the left", () => {
    expect(resolveQuireMarkerVisualRuns([{ text: "(1)", font: "Latin" }], "rtl")).toEqual([
      { text: ")", font: "Latin", direction: "rtl" },
      { text: "1", font: "Latin", direction: "ltr" },
      { text: "(", font: "Latin", direction: "rtl" }
    ]);
  });

  it("reverses Arabic letters across font runs", () => {
    expect(resolveQuireMarkerVisualRuns([{ text: "أ", font: "A" }, { text: "ب-", font: "B" }], "rtl")).toEqual([
      { text: "ب-", font: "B", direction: "rtl" },
      { text: "أ", font: "A", direction: "rtl" }
    ]);
  });
});
