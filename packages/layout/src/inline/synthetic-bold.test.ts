import { describe, expect, it } from "vitest";
import { layoutQuireInlineTextFragmentsFromQuireLayout } from "./quire-fragments";
import type { QuireTextMeasurer } from "../text";
import type { QuireInlineTextRun } from "./types";

/** Measurer whose bold "宋体" has no bold face: equal advances plus Word's 1/51 extra advance. */
const measurer: QuireTextMeasurer = {
  measureText: (text, font) => ({
    width: [...text].length * 14,
    ascent: 12,
    descent: 3,
    ...(/^bold .*宋体/u.test(font) ? { syntheticBoldAdvance: 14 / 51 } : {})
  })
};

/**
 * @param runs - Inline runs of one paragraph.
 * @param width - Available line width.
 * @returns Laid-out fragments.
 */
function layout(runs: readonly QuireInlineTextRun[], width = 400) {
  return layoutQuireInlineTextFragmentsFromQuireLayout({
    id: "synthetic-bold",
    rect: { x: 0, y: 0, width, height: 20 },
    runs,
    lineHeight: 20,
    textBaselineOffset: 15,
    textMeasurer: measurer,
    lineBreakMode: "word"
  });
}

describe("synthetic bold advance", () => {
  it("widens every glyph of a bold run whose family has no bold face", () => {
    const [regular, bold] = layout([
      { text: "格式文本", range: { from: 1, to: 5 }, font: "14px 宋体", marks: [] },
      { text: "可含加粗", range: { from: 5, to: 9 }, font: "bold 14px 宋体", marks: ["bold"] }
    ]);
    expect(regular?.letterSpacing).toBeUndefined();
    expect(regular?.rect.width).toBe(56);
    expect(bold?.letterSpacing).toBeCloseTo(14 / 51, 5);
    expect(bold?.rect.width).toBeCloseTo(56 + 4 * 14 / 51, 5);
    expect(bold?.caretStops?.at(-1)?.localX).toBeCloseTo(56 + 4 * 14 / 51, 5);
  });

  it("adds the advance to explicit character spacing", () => {
    const [bold] = layout([{ text: "加粗", range: { from: 1, to: 3 }, font: "bold 14px 宋体", letterSpacing: 1, marks: ["bold"] }]);
    expect(bold?.letterSpacing).toBeCloseTo(1 + 14 / 51, 5);
  });

  it("wraps earlier because the bold run is wider", () => {
    const text = "加".repeat(10);
    expect(layout([{ text, range: { from: 1, to: 11 }, font: "14px 宋体", marks: [] }], 140)).toHaveLength(1);
    expect(layout([{ text, range: { from: 1, to: 11 }, font: "bold 14px 宋体", marks: ["bold"] }], 140)).toHaveLength(2);
  });

  it("leaves designed bold faces and character-grid runs unchanged", () => {
    const [heiti] = layout([{ text: "加粗", range: { from: 1, to: 3 }, font: "bold 14px 黑体", marks: ["bold"] }]);
    expect(heiti?.letterSpacing).toBeUndefined();
    const [grid] = layout([{ text: "加粗", range: { from: 1, to: 3 }, font: "bold 14px 宋体", characterGrid: { mode: "cells", pitch: 14, spacing: 0, unit: "grapheme", align: "center" }, marks: ["bold"] }]);
    expect(grid?.letterSpacing).toBeUndefined();
  });
});
