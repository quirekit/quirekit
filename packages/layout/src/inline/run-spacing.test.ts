import { describe, expect, it } from "vitest";
import { layoutQuireInlineTextFragmentsFromQuireLayout } from "./quire-fragments";
import { keepRequiredShaping } from "./run-spacing";
import type { QuireInlineLayoutOptions, QuireInlineTextRun } from "./types";

/**
 * Lays out one run whose measurer pulls every pair of letters 2px together.
 *
 * @param run - Run text and spacing.
 * @param lineFit - Paragraph line-fit policy.
 * @param alignment - How the fitted line sits within the paragraph.
 * @returns Fragments of the only line.
 */
function layout(run: Partial<QuireInlineTextRun> & { readonly text: string }, lineFit?: QuireInlineLayoutOptions["lineFit"], alignment?: QuireInlineLayoutOptions["alignment"]) {
  return layoutQuireInlineTextFragmentsFromQuireLayout({
    id: "spacing", rect: { x: 0, y: 0, width: 400, height: 20 }, lineHeight: 20, textBaselineOffset: 15, lineBreakMode: "word", lineFit, alignment,
    runs: [{ range: { from: 1, to: 1 + run.text.length }, font: "16px serif", marks: [], ...run }],
    textMeasurer: { measureText: (text, font) => ({ width: /[\u4e00-\u9fff]/u.test(text) ? [...text].length * 16 : text.length * 10 - Math.max(0, text.length - 1) * 2,
      ascent: 12, descent: 4, ...(font.startsWith("bold") ? { syntheticBoldAdvance: 1 } : {}) }) }
  });
}

describe("underlined space fitting", () => {
  it("ends only the underline at the last non-space in a mixed run", () => {
    const base = { text: "A B  ", textDecoration: ["underline", "line-through"] as const };
    const [run] = layout(base, { hangTrailingSpaces: true, underlineTrailingSpaces: false }, "end");
    expect(run!.underline).toEqual({ style: "single", endOffset: 3 });
    expect(run!.range.to).toBe(6);
    expect(run!.textDecoration).toEqual(base.textDecoration);
    expect(layout(base, { underlineTrailingSpaces: true })[0]!.underline?.endOffset).toBeUndefined();
    const [wrapped] = layout(base, { hangTrailingSpaces: false, underlineTrailingSpaces: false }, "end");
    expect(wrapped!.rect.x + wrapped!.rect.width).toBe(400);
    expect(wrapped!.underline?.endOffset).toBe(3);
  });

  it("counts only spaces covered by a resolved underline and keeps the caret on its edge", () => {
    const fit = { hangTrailingSpaces: true, underlineTrailingSpaces: true };
    const base = { text: "甲  ", textDecoration: ["underline"] as const };
    const [run] = layout({ ...base, underline: { style: "double" } }, fit, "end");
    expect(run!.rect.x + run!.rect.width).toBe(400);
    expect(run!.caretStops!.at(-1)!.localX).toBe(run!.rect.width);
    for (const style of ["none", "words"]) {
      expect(layout({ ...base, underline: { style } }, fit, "end")[0]!.rect.x).toBe(384);
    }
    expect(layout({ text: base.text }, fit, "end")[0]!.rect.x).toBe(384);
    expect(layout(base, { hangTrailingSpaces: true }, "end")[0]!.rect.x).toBe(384);
  });
});

describe("inline kerning", () => {
  it("carries the state to the fragment and places carets by unkerned advances", () => {
    const [off] = layout({ text: "AVAV", kerning: false });
    expect(off?.kerning).toBe(false);
    expect(off?.rect.width).toBe(40);
    expect(off?.caretStops?.map(stop => stop.localX)).toEqual([0, 10, 20, 30, 40]);
    expect(layout({ text: "AVAV" })[0]?.kerning).toBeUndefined();
  });

  it("keeps joined scripts shaped as a whole", () => {
    const arabic: QuireInlineTextRun = { text: "سلام", range: { from: 1, to: 5 }, font: "16px serif", marks: [], kerning: false };
    expect(keepRequiredShaping(arabic).kerning).toBeUndefined();
    expect(keepRequiredShaping({ ...arabic, text: "AV中文" }).kerning).toBe(false);
  });
});

describe("tracking beside balanced spaces", () => {
  it("counts twice for East Asian text without doubling a synthesized-bold advance", () => {
    const text = "中文", balanced = { balanceSpaces: true };
    /** @param run - Run fields. @param lineFit - Line-fit policy. @returns Right edge of the line. */
    const right = (run: Partial<QuireInlineTextRun>, lineFit?: QuireInlineLayoutOptions["lineFit"]) => {
      const rect = layout({ text, ...run }, lineFit).at(-1)!.rect;
      return rect.x + rect.width;
    };
    // The second share goes between two characters, so the last one adds none.
    expect(right({ letterSpacing: 2 })).toBe(36);
    expect(right({ letterSpacing: 2 }, balanced)).toBe(38);
    expect(right({ font: "bold 16px serif" }, balanced)).toBe(34);
    expect(right({ font: "bold 16px serif", letterSpacing: 2 }, balanced)).toBe(40);
  });
});
