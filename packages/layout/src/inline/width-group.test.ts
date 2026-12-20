import { expect, it } from "vitest";
import { layoutQuireInlineTextFragmentsFromQuireLayout } from "./quire-fragments";
import type { QuireInlineTextRun } from "./types";

/** @param fit - Include the imported width constraint. @param width - Available inline size. @returns One paragraph with a separately tracked last glyph. */
function heading(fit: boolean, width = 8845 / 15) {
  const inlineFit = fit ? { key: "5", width: 8992 / 15 } : undefined;
  const run = { font: "66.6667px serif", marks: ["textStyle"], horizontalScale: 0.44, inlineFit };
  return layoutQuireInlineTextFragmentsFromQuireLayout({
    id: "heading", rect: { x: 0, y: 0, width, height: 160 },
    runs: [
      { ...run, text: "甲".repeat(19), range: { from: 1, to: 20 }, letterSpacing: 1 / 15 },
      { ...run, text: "乙", range: { from: 20, to: 21 }, letterSpacing: 102 / 15 }
    ],
    lineHeight: 80, textBaselineOffset: 64, lineBreakMode: "word", alignment: "justify",
    textMeasurer: { measureText: text => ({ width: text.length * 1000 / 15, ascent: 54, descent: 12 }) }
  });
}

it("keeps compressed words and their tracked final glyph together without changing ordinary wrapping", () => {
  const fitted = heading(true);
  expect(new Set(fitted.map(f => f.rect.y)).size).toBe(1);
  expect(fitted.at(-1)?.range?.to).toBe(21);
  expect(fitted.at(-1)?.horizontalScale).toBe(0.44);
  expect(fitted.at(-1)!.rect.x).toBeCloseTo(19 * 441 / 15);
  expect(fitted.at(-1)!.rect.x + fitted.at(-1)!.rect.width).toBeCloseTo(8845 / 15);
  const roomy = heading(true, 700).at(-1)!;
  expect(roomy.rect.x + roomy.rect.width).toBeCloseTo(8992 / 15);
  expect(new Set(heading(false).map(f => f.rect.y)).size).toBe(2);
});

it("derives a missing ratio for one group across fonts and wraps it after preceding content", () => {
  const inlineFit = { key: "42", width: 24 };
  const runs: QuireInlineTextRun[] = [
    { text: "甲乙", font: "10px A", range: { from: 1, to: 3 }, marks: [] },
    { text: "丙 ", font: "10px B", range: { from: 3, to: 5 }, marks: [], inlineFit },
    { text: "丁戊", font: "10px C", range: { from: 5, to: 7 }, marks: [], inlineFit }
  ];
  const fragments = layoutQuireInlineTextFragmentsFromQuireLayout({
    id: "fit", rect: { x: 0, y: 0, width: 36, height: 60 }, runs,
    lineHeight: 14, textBaselineOffset: 11, lineBreakMode: "word",
    textMeasurer: { measureText: text => ({ width: text.length * 10, ascent: 8, descent: 2 }) }
  });
  const group = fragments.filter(f => f.range!.from >= 3);
  expect(group.map(f => f.horizontalScale)).toEqual([0.6, 0.6]);
  expect(new Set(group.map(f => f.rect.y))).toEqual(new Set([14]));
  expect(group.map(f => f.rect.width)).toEqual([12, 12]);
  expect(runs[1]!.horizontalScale).toBeUndefined();
});
