import { describe, expect, it } from "vitest";
import { layoutQuireText } from "../layout";
import { describeQuireTextSegment } from "./policy";

/**
 * Lays out one run with a fixed 10px advance per grapheme.
 *
 * @param text - Source text.
 * @param width - Available inline extent.
 * @returns Source text of each wrapped line.
 */
function lines(text: string, width: number): string[] {
  const result = layoutQuireText({ runs: [{ text, font: "16px test" }], maxWidth: width, lineHeight: 24, baselineOffset: 18,
    measureText: value => ({ width: [...value].length * 10, height: 16 }) });
  return result.lines.map(line => result.clusters.slice(line.clusterStart, line.clusterEnd)
    .map(cluster => text.slice(cluster.offset, cluster.offset + cluster.length)).join(""));
}

describe("word units for text without spaces", () => {
  it.each([".", "%", "@", "/", "$", ",", "(", ")", "\"", "é", "Ω", "Ж", "’", "“", "—", "…", "·"])(
    "joins %s to adjacent word characters", segment => {
      expect(describeQuireTextSegment(segment).kind).toBe("word");
    });

  it.each(["国", "あ", "ア", "ｱ", "한", "，", "。", "（", "ก", "😀", "​"])(
    "keeps %s an independent break unit", segment => {
      expect(describeQuireTextSegment(segment).kind).toBe("grapheme");
    });

  it.each([
    ["成功率99.99%", 80, ["成功率", "99.99%"]],
    ["见x@y.com", 70, ["见", "x@y.com"]],
    ["例e.g.", 40, ["例", "e.g."]],
    ["简历résumé", 60, ["简历", "résumé"]]
  ] as const)("moves %s whole to the next line as Word does", (text, width, expected) => {
    expect(lines(text, width)).toEqual(expected);
  });

  it("still breaks after a hyphen inside a joined string", () => {
    expect(lines("github.com/a-bc/d", 130)).toEqual(["github.com/a-", "bc/d"]);
  });
});
