import { describe, expect, it } from "vitest";
import { layoutQuireInlineTextFragmentsFromQuireLayout } from "./quire-fragments";
import { keepRequiredShaping } from "./run-spacing";
import type { QuireInlineLayoutOptions, QuireInlineTextRun } from "./types";

/**
 * Lays out one run whose measurer pulls every pair of letters 2px together.
 *
 * @param run - Run text and spacing.
 * @param lineFit - Paragraph line-fit policy.
 * @returns Fragments of the only line.
 */
function layout(run: Partial<QuireInlineTextRun> & { readonly text: string }, lineFit?: QuireInlineLayoutOptions["lineFit"]) {
  return layoutQuireInlineTextFragmentsFromQuireLayout({
    id: "spacing", rect: { x: 0, y: 0, width: 400, height: 20 }, lineHeight: 20, textBaselineOffset: 15, lineBreakMode: "word", lineFit,
    runs: [{ range: { from: 1, to: 1 + run.text.length }, font: "16px serif", marks: [], ...run }],
    textMeasurer: { measureText: (text, font) => ({ width: /[\u4e00-\u9fff]/u.test(text) ? [...text].length * 16 : text.length * 10 - Math.max(0, text.length - 1) * 2,
      ascent: 12, descent: 4, ...(font.startsWith("bold") ? { syntheticBoldAdvance: 1 } : {}) }) }
  });
}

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
