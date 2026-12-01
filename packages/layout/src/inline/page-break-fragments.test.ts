import { describe, expect, it } from "vitest";
import { layoutQuireInlineTextFragmentsFromQuireLayout } from "./quire-fragments";
import type { QuireInlineTextRun } from "./types";

/** @param breakText - Text of the page break run. @returns Fragments of "P1" followed by a page break ending the paragraph. */
function layout(breakText: string) {
  const runs: QuireInlineTextRun[] = [
    { text: "P1", range: { from: 1, to: 3 }, font: "10px sans-serif", marks: [] },
    { text: breakText, range: { from: 3, to: 4 }, font: "10px sans-serif", marks: [], breakAfter: "page" }
  ];
  return layoutQuireInlineTextFragmentsFromQuireLayout({
    id: "p", rect: { x: 0, y: 0, width: 200, height: 20 }, runs, lineHeight: 20, textBaselineOffset: 15,
    textMeasurer: { measureText: text => ({ width: text.length * 10, ascent: 8, descent: 2 }) }, lineBreakMode: "word"
  });
}

/** @param fragments - Fragments. @returns Distinct line tops. */
const lineTops = (fragments: ReturnType<typeof layout>) => [...new Set(fragments.map(fragment => fragment.rect.y))];

describe("closing page breaks", () => {
  it("opens a line for the paragraph mark when the break is a line break", () => {
    expect(lineTops(layout("\n"))).toEqual([0, 20]);
  });

  it("breaks the page after a paragraph holding only a closing page break", () => {
    const fragments = layoutQuireInlineTextFragmentsFromQuireLayout({
      id: "p", rect: { x: 0, y: 0, width: 200, height: 20 }, lineHeight: 20, textBaselineOffset: 15,
      runs: [{ text: "", range: { from: 1, to: 2 }, font: "10px sans-serif", marks: [], breakAfter: "page" }],
      textMeasurer: { measureText: text => ({ width: text.length * 10, ascent: 8, descent: 2 }) }, lineBreakMode: "word"
    });
    expect(lineTops(fragments)).toEqual([0]);
    expect(fragments.find(fragment => fragment.breakAfter === "page")?.caretStops.map(stop => stop.position.pos)).toEqual([1, 2]);
  });

  it("keeps the paragraph mark on the break's line and gives it a caret stop", () => {
    const fragments = layout("");
    expect(lineTops(fragments)).toEqual([0]);
    const breakFragment = fragments.find(fragment => fragment.breakAfter === "page");
    expect(breakFragment?.caretStops.map(stop => stop.position.pos)).toEqual([3, 4]);
  });
});
