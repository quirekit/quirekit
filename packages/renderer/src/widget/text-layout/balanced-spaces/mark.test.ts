import { describe, expect, it } from "vitest";
import { layoutQuireText } from "../layout";
import type { QuireTextRun } from "../types";

/**
 * Lays out 12px text whose Latin space is a quarter of an em.
 *
 * @param text - Source text.
 * @param balanceSpaces - Paragraph policy.
 * @param run - Run overrides.
 * @param width - Available CSS pixels.
 * @returns Canonical layout geometry.
 */
function layout(text: string, balanceSpaces: boolean, run: Partial<QuireTextRun> = {}, width = 400) {
  return layoutQuireText({ runs: [{ text, font: "12px serif", ...run }], maxWidth: width, lineHeight: 16, baselineOffset: 12,
    measureText: value => ({ width: [...value].reduce((sum, ch) => sum + (ch === " " ? 3 : ch.codePointAt(0)! > 0x2e80 ? 12 : 6), 0), height: 12 }),
    lineFit: { balanceSpaces, hangTrailingSpaces: true } });
}

/** @param result - Laid-out text. @returns Left edge of every cluster. */
function starts(result: ReturnType<typeof layout>): number[] {
  return result.clusters.map(cluster => cluster.x);
}

describe("balanced spaces", () => {
  it("makes spaces beside East Asian text and rows of spaces half an em wide", () => {
    expect(starts(layout("中    文", true)).at(-1)).toBe(36);
    expect(starts(layout("中    文", false)).at(-1)).toBe(24);
    expect(starts(layout("a  b", true))).toEqual([0, 6, 12, 18]);
    expect(starts(layout("中 a", true))).toEqual([0, 12, 18]);
  });

  it("retains the half-em width of fitted spaces on both sides of a line break", () => {
    const result = layout("甲   ", true, { fitSpaces: true }, 25);
    expect(result.lines[0]?.end.offset).toBe(3);
    expect(result.clusters.map(c => c.advance)).toEqual([12, 6, 6, 6]);
    expect(starts(result)).toEqual([0, 12, 18, 0]);
  });

  it("keeps a lone space between letters", () => {
    expect(starts(layout("a b", true))).toEqual([0, 6, 9]);
  });

  it("lets East Asian text and balanced spaces take the wide spacing", () => {
    const spaced = { letterSpacing: 1, wideSpacing: 1 };
    expect(starts(layout("中 文a b", true, spaced))).toEqual([0, 14, 22, 36, 43, 47]);
  });

  it("wraps with the balanced widths and starts the next line at its edge", () => {
    const result = layout("中 文字", true, {}, 40);
    expect(result.lines).toHaveLength(2);
    expect(result.clusters.at(-1)?.x).toBe(0);
    expect(layout("中 文字", false, {}, 40).lines).toHaveLength(1);
  });
});
