import { describe, expect, it } from "vitest";
import { transformQuirePoint } from "@quirekit/renderer";
import { projectQuireDrawingTextGeometry, resolveQuireDrawingTextInnerFrame } from "./transform";

const insets = { top: 5, right: 10, bottom: 5, left: 10 };

describe("vertical drawing text", () => {
  it("measures the story in the logical frame with swapped sides", () => {
    expect(resolveQuireDrawingTextInnerFrame({ width: 120, height: 200 }, insets, undefined)).toEqual({ width: 100, height: 190 });
    expect(resolveQuireDrawingTextInnerFrame({ width: 120, height: 200 }, insets, "vertical-rl"))
      .toEqual({ width: 190, height: 100, writingMode: "vertical-rl" });
  });

  it("turns the first line to the right edge of the inner frame", () => {
    const story = { id: "s", range: { from: 0, to: 1 }, rect: { x: 0, y: 0, width: 190, height: 100 } };
    const frame = { x: 50, y: 70, width: 120, height: 200 };
    const { translation, paintTransform } = projectQuireDrawingTextGeometry(frame, story,
      { insets, rotation: 0, width: 190, height: 100, writingMode: "vertical-rl" });
    expect(translation).toEqual({ dx: 60, dy: 75 });
    // Logical top-left lands on the physical inner top-right; the line end on the bottom-right.
    expect(transformQuirePoint({ x: 60, y: 75 }, paintTransform!)).toEqual({ x: 160, y: 75 });
    expect(transformQuirePoint({ x: 250, y: 75 }, paintTransform!)).toEqual({ x: 160, y: 265 });
  });
});
