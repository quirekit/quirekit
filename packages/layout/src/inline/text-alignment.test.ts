import { describe, expect, it } from "vitest";
import type { QuireShapedVisualRun } from "@quirekit/renderer";
import { resolveQuireLineTextAlignment } from "./text-alignment";

/** @param ascent - Run ascent. @param descent - Run descent. @returns Minimal visual run with measured extents. */
const run = (ascent?: number, descent?: number) => ({ line: 0, run: 0, direction: "ltr", x: 0, clusters: [], codepoints: [],
  ...(ascent === undefined ? {} : { ascent }), ...(descent === undefined ? {} : { descent }) }) as unknown as QuireShapedVisualRun;

describe("vertical character alignment on a line", () => {
  // A 32px run (26 above, 6 below the baseline) beside a 16px run (13 above, 3 below).
  const large = run(26, 6);
  const small = run(13, 3);

  it("keeps the shared baseline when unset and for runs without extents", () => {
    expect(resolveQuireLineTextAlignment(undefined, [large, small])(small)).toBe(0);
    expect(resolveQuireLineTextAlignment("center", [large, small, run()])(run())).toBe(0);
  });

  it("moves smaller runs to the top, centre or bottom of the line's text box", () => {
    expect(resolveQuireLineTextAlignment("top", [large, small])(small)).toBe(-13);
    expect(resolveQuireLineTextAlignment("bottom", [large, small])(small)).toBe(3);
    expect(resolveQuireLineTextAlignment("center", [large, small])(small)).toBe(-5);
    // The tallest run defines the box and stays where it is.
    for (const alignment of ["top", "center", "bottom"] as const) {
      expect(resolveQuireLineTextAlignment(alignment, [large, small])(large)).toBe(0);
    }
  });
});
