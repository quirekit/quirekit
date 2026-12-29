import { describe, expect, it } from "vitest";
import { layoutQuireText } from "../layout";
import type { QuireTextLayoutOptions } from "../types";

/**
 * Lays out one 10px run where every glyph is a full em unless listed as proportional.
 * @param text - Source text.
 * @param width - Available CSS pixels.
 * @param lineFit - Paragraph line-fit policy.
 * @returns Canonical layout geometry.
 */
function layout(text: string, width = 400, lineFit: QuireTextLayoutOptions["lineFit"] = { compressAdjacentPunctuation: true }) {
  return layoutQuireText({ runs: [{ text, font: "10px serif" }], maxWidth: width, lineHeight: 14, baselineOffset: 10,
    measureText: value => ({ width: [...value].reduce((sum, ch) => sum + ("“”‘’".includes(ch) ? 5 : 10), 0), height: 10 }), lineFit });
}

/** @param text - Source text. @param width - Available width. @param lineFit - Policy. @returns Cluster advances. */
function advances(text: string, width?: number, lineFit?: QuireTextLayoutOptions["lineFit"]): number[] {
  return layout(text, width, lineFit).clusters.map(cluster => cluster.advance);
}

describe("adjacent full-width punctuation compression", () => {
  it("removes the blank half of a closing mark followed by a closing or opening mark", () => {
    expect(advances("甲。」乙")).toEqual([10, 5, 10, 10]);
    expect(advances("甲》（乙")).toEqual([10, 5, 10, 10]);
    expect(advances("甲」、【乙")).toEqual([10, 5, 5, 10, 10]);
  });

  it("removes the blank half between consecutive opening marks", () => {
    expect(advances("甲（「《乙")).toEqual([10, 5, 5, 10, 10]);
  });

  it("keeps question marks, ellipses, opening-closing pairs and proportional quotes at their natural advance", () => {
    expect(advances("甲，？乙")).toEqual([10, 10, 10, 10]);
    expect(advances("甲？。乙")).toEqual([10, 10, 10, 10]);
    expect(advances("甲（）乙")).toEqual([10, 10, 10, 10]);
    expect(advances("甲，…乙")).toEqual([10, 10, 10, 10]);
    expect(advances("甲。”乙")).toEqual([10, 10, 5, 10]);
  });

  it("is disabled unless the paragraph requests it", () => {
    expect(advances("甲。」乙", 400, {})).toEqual([10, 10, 10, 10]);
  });

  it("drops the reduction when the second mark starts a new line", () => {
    const result = layout("甲）（乙", 20);
    expect(result.lines).toHaveLength(2);
    expect(result.clusters.map(cluster => [cluster.x, cluster.advance])).toEqual([[0, 10], [10, 10], [0, 10], [10, 10]]);
  });

  it("does not compress an already compressed mark again to fit the line", () => {
    const result = layout("甲。」乙丙", 40, { compressAdjacentPunctuation: true, compressPunctuation: true });
    expect(result.lines).toHaveLength(2);
    expect(result.clusters.slice(0, 3).map(cluster => cluster.advance)).toEqual([10, 5, 10]);
  });

  it("follows the first mark's own kerning state", () => {
    /** @param kerning - State of the first mark's run. @returns Cluster advances. */
    const pair = (kerning?: boolean) => layoutQuireText({ runs: [{ text: "甲。", font: "10px serif", kerning }, { text: "」乙", font: "10px serif", kerning: false }],
      maxWidth: 400, lineHeight: 14, baselineOffset: 10, measureText: value => ({ width: [...value].length * 10, height: 10 }),
      lineFit: { compressAdjacentPunctuation: true } }).clusters.map(cluster => cluster.advance);
    expect(pair(true)).toEqual([10, 5, 10, 10]);
    expect(pair()).toEqual([10, 5, 10, 10]);
    expect(pair(false)).toEqual([10, 10, 10, 10]);
  });
});
