import { describe, expect, it } from "vitest";
import { layoutQuireText } from "../layout";
import type { QuireTextLayoutOptions } from "../types";

/**
 * Lays out ten-pixel characters in a fixed width.
 *
 * @param text - Paragraph text.
 * @param width - Available CSS pixels.
 * @param alignment - Paragraph alignment.
 * @param hangPunctuation - Whether closing marks may hang.
 * @returns Canonical layout geometry.
 */
function layout(text: string, width: number, alignment: QuireTextLayoutOptions["alignment"] = "start", hangPunctuation = true) {
  return layoutQuireText({ runs: [{ text, font: "10px serif" }], maxWidth: width, alignment, lineHeight: 14, baselineOffset: 10,
    measureText: value => ({ width: [...value].length * 10, height: 10 }), lineFit: { hangPunctuation } });
}

describe("hanging closing punctuation", () => {
  it("keeps a closing mark that overflows by itself on the line", () => {
    const result = layout("甲乙丙丁。戊", 40);
    expect(result.lines).toHaveLength(2);
    expect(result.lines[0]?.end).toEqual({ run: 0, offset: 5 });
    expect(result.clusters[4]).toMatchObject({ offset: 4, x: 40 });
  });

  it("moves the mark with the preceding character when hanging is off", () => {
    const result = layout("甲乙丙丁。戊", 40, "start", false);
    expect(result.lines[0]?.end).toEqual({ run: 0, offset: 3 });
  });

  it("does not hang ellipses, dashes or opening marks", () => {
    for (const mark of ["…", "—", "（"]) {
      expect(layout(`甲乙丙丁${mark}戊`, 40).lines[0]?.end).not.toEqual({ run: 0, offset: 5 });
    }
  });

  it("fills the slot before a hanging mark whatever the alignment", () => {
    for (const alignment of ["start", "center", "end", "justify"] as const) {
      const result = layout("甲乙丙。戊", 35, alignment);
      expect(result.lines[0]?.end).toEqual({ run: 0, offset: 4 });
      const xs = result.clusters.slice(0, 4).map(cluster => cluster.x);
      expect(xs[0]).toBe(0);
      expect(xs[3]).toBeCloseTo(35);
    }
  });

  it("hangs past an indented first row but not into a slot that does not reach the row end", () => {
    const indented = layoutQuireText({ runs: [{ text: "甲乙丙。戊", font: "10px serif" }], maxWidth: 40, lineHeight: 14, baselineOffset: 10,
      lineSlots: [[{ x: 10, width: 30 }]], measureText: value => ({ width: [...value].length * 10, height: 10 }), lineFit: { hangPunctuation: true } });
    expect(indented.lines[0]?.end).toEqual({ run: 0, offset: 4 });
    const bordered = layoutQuireText({ runs: [{ text: "甲乙丙。戊", font: "10px serif" }], maxWidth: 60, lineHeight: 14, baselineOffset: 10,
      lineSlots: [[{ x: 0, width: 30 }]], measureText: value => ({ width: [...value].length * 10, height: 10 }), lineFit: { hangPunctuation: true } });
    expect(bordered.lines[0]?.end).not.toEqual({ run: 0, offset: 4 });
  });

  it("ends the paragraph without an empty trailing line", () => {
    expect(layout("甲乙丙丁。", 40).lines).toHaveLength(1);
  });
});
