import { describe, expect, it } from "vitest";
import { attachQuireWritingModeFrame, resolveQuireContentWritingModeFrame } from "@quirekit/layout/writing-mode";
import type { QuireLayoutNode, QuireSubLayoutQueryProducts } from "../../layout";
import { buildQuireSubLayoutCaretGeometry } from "./caret";
import { hitTestQuireSubLayoutQueryProducts } from "./hit";
import { buildQuireSubLayoutRangeGeometriesForNode } from "./range";

/** Physical content rectangle of a 40px wide, 200px tall vertical cell. */
const physical = { x: 100, y: 50, width: 40, height: 200 };

/**
 * Creates one vertical cell node whose single logical line holds four
 * characters at document positions 10 to 14, 16px apart.
 *
 * @returns Layout node with frame-carrying products.
 */
function verticalCell(): QuireLayoutNode {
  const line = { x: 100, y: 50, width: 64, height: 20 };
  const products: QuireSubLayoutQueryProducts = {
    selectionRects: [{ textFragmentId: "t", range: { from: 10, to: 14 }, rect: line }],
    caretStops: [0, 1, 2, 3, 4].map((index) => ({
      textFragmentId: "t", position: { pos: 10 + index }, rect: { x: 100 + index * 16, y: 50, width: 1, height: 20 }
    })),
    hitTargets: [{ id: "hit", range: { from: 10, to: 14 }, rect: line }],
    inputAnchors: []
  };
  return {
    id: "cell", kind: "block", range: { from: 9, to: 15 }, rect: physical, children: [],
    subLayoutQueryProducts: attachQuireWritingModeFrame(products, resolveQuireContentWritingModeFrame(physical, "vertical-rl"))
  };
}

describe("vertical-flow query products", () => {
  it("maps a click down the column to the character boundary under it", () => {
    const hit = hitTestQuireSubLayoutQueryProducts([verticalCell()], { x: 130, y: 75 });
    expect(hit?.kind === "position" ? hit.position.pos : null).toBe(12);
  });

  it("draws the caret as a horizontal bar across the column", () => {
    expect(buildQuireSubLayoutCaretGeometry([verticalCell()], 12, 1)?.rect)
      .toEqual({ x: 120, y: 82, width: 20, height: 1 });
  });

  it("highlights a selection as a vertical band of the column", () => {
    const [geometry] = buildQuireSubLayoutRangeGeometriesForNode(verticalCell(), { from: 11, to: 13 }, physical);
    expect(geometry?.rect).toEqual({ x: 120, y: 66, width: 20, height: 32 });
  });
});
