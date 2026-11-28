import { describe, expect, it } from "vitest";
import { layoutQuireText } from "../layout";
import type { QuireTextLineSlot } from "../types";

/** @param slots - Declared row slots. @returns Layout of one glyph wider than the 5px row. */
function layout(slots: readonly (readonly QuireTextLineSlot[])[]) {
  return layoutQuireText({ runs: [{ text: "A", font: "10px serif" }], maxWidth: 5, lineHeight: 14, baselineOffset: 10,
    lineSlots: slots, measureText: value => ({ width: value.length * 10, height: 10 }) });
}

describe("indivisible overflow in declared rows", () => {
  it("overflows an unobstructed declared row instead of emptying every declared row", () => {
    expect(layout([[{ x: 0, width: 5 }], [{ x: 0, width: 5 }], [{ x: 0, width: 5 }]]).lines).toHaveLength(1);
  });

  it("still skips a row narrowed by an exclusion", () => {
    const result = layout([[{ x: 0, width: 2 }], [{ x: 0, width: 5 }]]);
    expect(result.lines).toHaveLength(2);
    expect(result.lines[0]?.end).toEqual(result.lines[0]?.start);
  });
});
