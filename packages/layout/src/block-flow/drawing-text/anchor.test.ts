import { describe, expect, it } from "vitest";
import { resolveQuireDrawingTextAnchorOffset } from "./transform";

/**
 * Creates a fixed-frame story whose blocks end 32px below its top.
 *
 * @returns Story reporting the 42px frame height, as fixed frames do.
 */
function story() {
  return {
    id: "s", range: { from: 0, to: 4 }, rect: { x: 0, y: 10, width: 42, height: 42 },
    children: [
      { id: "a", range: { from: 0, to: 2 }, rect: { x: 0, y: 10, width: 42, height: 16 } },
      { id: "b", range: { from: 2, to: 4 }, rect: { x: 0, y: 26, width: 42, height: 16 } }
    ]
  };
}

describe("drawing text vertical anchor", () => {
  it("places a short story at the top, middle or bottom of its frame by its blocks", () => {
    expect(resolveQuireDrawingTextAnchorOffset(42, story(), undefined)).toBe(0);
    expect(resolveQuireDrawingTextAnchorOffset(42, story(), "top")).toBe(0);
    expect(resolveQuireDrawingTextAnchorOffset(42, story(), "center")).toBe(5);
    expect(resolveQuireDrawingTextAnchorOffset(42, story(), "bottom")).toBe(10);
  });

  it("keeps an overflowing story at the top", () => {
    expect(resolveQuireDrawingTextAnchorOffset(20, story(), "center")).toBe(0);
  });
});
