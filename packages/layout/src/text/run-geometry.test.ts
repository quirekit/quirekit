import { describe, expect, it } from "vitest";
import { resolveQuireTextFragmentCaretRect, resolveQuireTextFragmentRunRect } from "./run-geometry";
import type { QuireTextFragment } from "./types";

/**
 * Creates a minimal fragment for run-geometry tests.
 *
 * @param metrics - Optional run ascent and descent.
 * @returns Text fragment with a line box taller than the small run.
 */
function createFragment(
  metrics: { readonly runAscent?: number; readonly runDescent?: number } = {}
): QuireTextFragment {
  return {
    id: "fragment",
    text: "small",
    range: { from: 1, to: 6 },
    rect: { x: 10, y: 20, width: 40, height: 34 },
    font: "13px sans-serif",
    lineHeight: 34,
    baseline: 46,
    ...metrics,
    caretStops: [
      { position: { pos: 1, bias: 1 }, localX: 0 },
      { position: { pos: 6, bias: -1 }, localX: 40 }
    ]
  };
}

describe("resolveQuireTextFragmentRunRect", () => {
  it("uses run ascent and descent instead of a taller sibling's line box", () => {
    expect(resolveQuireTextFragmentRunRect(
      createFragment({ runAscent: 12, runDescent: 4 })
    )).toEqual({ x: 10, y: 34, width: 40, height: 16 });
  });

  it("keeps the legacy line box when run metrics are unavailable", () => {
    expect(resolveQuireTextFragmentRunRect(createFragment())).toEqual({
      x: 10,
      y: 20,
      width: 40,
      height: 34
    });
  });
});

describe("resolveQuireTextFragmentCaretRect", () => {
  it("sizes the caret from the font size around the baseline, ignoring widened run extents", () => {
    const fragment = { ...createFragment({ runAscent: 21, runDescent: 9 }), font: "20px \"Noto Serif SC\", serif" };
    expect(resolveQuireTextFragmentCaretRect(fragment)).toEqual({ x: 10, y: 27.25, width: 40, height: 23.75 });
  });

  it("gives empty and collapsed fragments the same caret as text of the same size", () => {
    const text = { ...createFragment({ runAscent: 15, runDescent: 4 }), font: "20px Calibri" };
    const collapsed = { ...createFragment(), text: "", font: "20px Calibri" };
    expect(resolveQuireTextFragmentCaretRect(collapsed)).toEqual(resolveQuireTextFragmentCaretRect(text));
  });

  it("keeps the run box when the font size cannot be read", () => {
    expect(resolveQuireTextFragmentCaretRect({ ...createFragment({ runAscent: 12, runDescent: 4 }), font: "serif" }))
      .toEqual({ x: 10, y: 34, width: 40, height: 16 });
  });
});
