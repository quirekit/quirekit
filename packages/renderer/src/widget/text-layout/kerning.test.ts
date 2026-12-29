import { describe, expect, it } from "vitest";
import { layoutQuireText } from "./layout";
import type { QuireTextLayoutOptions } from "./types";

/**
 * Lays out text whose measurer pulls every pair of letters 2px together.
 *
 * @param kerning - Kerning state of the run.
 * @param extra - Layout overrides.
 * @returns Canonical layout geometry.
 */
function layout(kerning: boolean | undefined, extra: Partial<QuireTextLayoutOptions> = {}) {
  return layoutQuireText({ runs: [{ text: "AVAV AV", font: "10px serif", kerning }], maxWidth: 400, lineHeight: 14, baselineOffset: 10,
    measureText: value => ({ width: value.length * 10 - Math.max(0, value.length - 1) * 2, height: 10 }), ...extra });
}

describe("pair kerning", () => {
  it("advances every grapheme by its own width when the run turns kerning off", () => {
    expect(layout(false).clusters.map(cluster => cluster.advance)).toEqual(Array(7).fill(10));
    expect(layout(true).clusters.at(-1)?.x).toBe(50);
    expect(layout(undefined).clusters.at(-1)?.x).toBe(50);
  });

  it("breaks lines at the same widths it places clusters with", () => {
    expect(layout(false, { maxWidth: 65 }).lines).toHaveLength(2);
    expect(layout(false, { maxWidth: 70 }).lines).toHaveLength(1);
    expect(layout(true, { maxWidth: 65 }).lines).toHaveLength(1);
  });
});
