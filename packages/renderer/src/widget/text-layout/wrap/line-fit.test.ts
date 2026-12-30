import { describe, expect, it } from "vitest";
import { layoutQuireText } from "../layout";
import type { QuireTextLayoutOptions } from "../types";

/** @param text - Text in one or more styled runs. @param width - Available CSS pixels.
 * @param lineFit - Paragraph wrapping policy. @returns Canonical layout geometry. */
function layout(text: string[], width: number, lineFit?: QuireTextLayoutOptions["lineFit"]) {
  return layoutQuireText({ runs: text.map((value, i) => ({ text: value, font: i ? "bold 10px serif" : "10px serif" })),
    maxWidth: width, alignment: "justify", justifySoftBreaks: false, lineHeight: 14, baselineOffset: 10,
    measureText: value => ({ width: value.length * 10, height: 10 }), lineFit });
}

describe("line fitting at the text boundary", () => {
  it("keeps preserved blanks with the preceding text across run boundaries and a forced break", () => {
    const result = layout(["甲乙", "   ", "   \n收件人"], 50, { hangTrailingSpaces: true });
    expect(result.lines).toHaveLength(2);
    expect(result.lines[0]?.end).toEqual({ run: 2, offset: 3 });
    expect(result.clusters.slice(0, 2).map(c => c.x)).toEqual([0, 10]);
    expect(result.clusters.slice(2, 8).map(c => [c.run, c.offset])).toEqual([[1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]]);
  });

  it("starts a following word on a fresh line and preserves the selectable source spaces", () => {
    const result = layout(["甲", " ".repeat(10), "乙"], 40, { hangTrailingSpaces: true });
    expect(result.lines.map(l => l.end)).toEqual([{ run: 1, offset: 10 }, { run: 2, offset: 1 }]);
    expect(result.clusters.at(-1)?.x).toBe(0);
    expect(layout(["甲", "    "], 40).lines).toHaveLength(2);
    expect(layout(["甲", "    "], 40, { hangTrailingSpaces: false }).lines).toHaveLength(2);
  });

  it("aligns right and centred lines without their hanging trailing spaces", () => {
    const aligned = (alignment: "end" | "center", hangTrailingSpaces: boolean) => layoutQuireText({
      runs: [{ text: "甲乙", font: "10px serif" }, { text: "   ", font: "10px serif" }], maxWidth: 100, alignment,
      lineHeight: 14, baselineOffset: 10, measureText: value => ({ width: value.length * 10, height: 10 }), lineFit: { hangTrailingSpaces }
    }).clusters[0]?.x;
    expect(aligned("end", true)).toBe(80);
    expect(aligned("center", true)).toBe(40);
    expect(aligned("end", false)).toBe(50);
  });

  it.each([["end", 50], ["center", 25]] as const)("includes fitted spaces but hangs the plain suffix for %s", (alignment, x) => {
    const result = layoutQuireText({
      runs: [{ text: "甲乙", font: "10px serif" }, { text: "   ", font: "10px serif", fitSpaces: true },
        { text: "  ", font: "10px serif" }], maxWidth: 100, alignment,
      lineHeight: 14, baselineOffset: 10, measureText: value => ({ width: value.length * 10, height: 10 }),
      lineFit: { hangTrailingSpaces: true }
    });
    expect(result.clusters[0]?.x).toBe(x);
    expect(result.clusters[5]?.x).toBe(x + 50);
  });

  it("wraps fitted spaces and reserves their natural width before justification", () => {
    const result = layoutQuireText({
      runs: [{ text: "甲乙", font: "10px serif" }, { text: "     ", font: "10px serif", fitSpaces: true },
        { text: "丙", font: "10px serif" }], maxWidth: 65, alignment: "justify",
      lineHeight: 14, baselineOffset: 10, measureText: value => ({ width: value.length * 10, height: 10 }),
      lineFit: { hangTrailingSpaces: true }
    });
    expect(result.lines[0]?.end).toEqual({ run: 1, offset: 4 });
    expect(result.clusters.slice(0, 6).map(c => c.advance)).toEqual([15, 10, 10, 10, 10, 10]);
    expect(result.clusters[6]?.x).toBe(0);
  });

  it("counts the fitted tail when compressing punctuation on a justified line", () => {
    const result = layoutQuireText({
      runs: [{ text: "甲，乙", font: "10px serif" }, { text: "  ", font: "10px serif", fitSpaces: true }],
      maxWidth: 37, alignment: "justify", lineHeight: 14, baselineOffset: 10,
      measureText: value => ({ width: value.length * 10, height: 10 }),
      lineFit: { compressPunctuation: true, hangTrailingSpaces: true }
    });
    expect(result.lines[0]?.end).toEqual({ run: 1, offset: 1 });
    expect(result.clusters.slice(0, 4).map(c => c.advance)).toEqual([10, 7, 10, 10]);
  });

  it("uses only the needed full-width punctuation space when it admits another character", () => {
    const result = layout(["甲，", "乙、丙丁"], 57, { compressPunctuation: true });
    expect(result.lines).toHaveLength(1);
    expect(result.clusters.map(c => c.advance)).toEqual([10, 8.5, 10, 8.5, 10, 10]);
    expect(layout(["甲，乙、丙丁"], 67, { compressPunctuation: true }).clusters.map(c => c.advance)).toEqual(Array(6).fill(10));
    expect(layout(["甲，乙、丙丁"], 57).lines).toHaveLength(2);
  });

  it("keeps a proportional punctuation glyph's measured advance", () => {
    const result = layoutQuireText({ runs: [{ text: "甲，乙丁", font: "14px serif" }],
      maxWidth: 39, lineHeight: 18, baselineOffset: 14, lineFit: { compressPunctuation: true },
      measureText: value => ({ width: value.length * 10, height: 14 }) });
    expect(result.lines).toHaveLength(2);
    expect(result.clusters.find(cluster => cluster.offset === 1)?.advance).toBe(10);
  });

  it("breaks a line that would need 0.6 of a character or more from all its marks together", () => {
    const text = "甲，乙，丙，丁戊己";
    /** @param width - Available CSS pixels. @returns Characters on the first line. */
    const first = (width: number) => layout([text], width, { compressPunctuation: true }).lines[0]!.end.offset;
    expect(first(80 - 5.8)).toBe(8);
    expect(first(80 - 6)).toBe(7);
  });

  it("compresses a comma to let the final stop hang", () => {
    const lines = (compressPunctuation: boolean) =>
      layout(["甲，乙丙。丁戊"], 36, { compressPunctuation, hangPunctuation: true });
    expect(lines(false).lines[0]!.end.offset).toBe(3);
    const both = lines(true);
    expect(both.lines[0]!.end.offset).toBe(5);
    expect(both.clusters.slice(0, 5).map(c => c.x)).toEqual([0, 10, 16, 26, 36]);
  });
});
