import { describe, expect, it } from "vitest";
import { layoutQuireDrawingText } from "./fit";
import { projectQuireDrawingTextGeometry, resolveQuireDrawingTextAnchorOffset } from "./transform";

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

it("keeps an unwrapped transform centered without resizing its fixed object", () => {
  const rect = { x: 0, y: 0, width: 80, height: 30 };
  const frame = { ...rect, x: 90, y: 100 };
  const range = { from: 0, to: 5 };
  const passes: boolean[] = [];
  const geometry = {
    width: rect.width, height: rect.height, preserveInlineExtent: true, rotation: 0,
    insets: { top: 0, right: 0, bottom: 0, left: 0 }
  };
  const measured = layoutQuireDrawingText({
    ...geometry, sizing: "fixed-frame",
    /** @param width - Story width. @param unwrapped - Explicit breaks only. @returns One fixed-width run. */
    measure(width, unwrapped) {
      passes.push(unwrapped);
      return { id: "body", rect: { ...rect, width }, range, textFragments: [{
        id: "ink", rect: { ...rect, width: 120 }, text: "ABCDE", range, caretStops: [], font: "24px Test", baseline: 20, lineHeight: 30
      }] };
    }
  });
  expect(passes).toEqual([true, true]);
  expect(measured.rect.width).toBeCloseTo(120, 1);
  const { translation } = projectQuireDrawingTextGeometry(frame, measured, geometry);
  expect(translation.dx + measured.rect.width / 2).toBe(130);
  expect(frame.width).toBe(80);
});
