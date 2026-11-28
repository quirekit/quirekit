import { describe, expect, it } from "vitest";
import type { DrawingPayload } from "../model/types";
import { mergeDrawingOverflow, outsetDrawingFrameRect, resolveDrawingOutsideOutline } from "./outline";

const picture: DrawingPayload = {
  drawingId: "d", kind: "picture", extent: { width: 144, height: 72 },
  transform: { rotation: 0, flipHorizontal: false, flipVertical: false, lockAspectRatio: true },
  appearance: { fill: { kind: "solid", color: "#00FF00", opacity: 1 }, stroke: { kind: "solid", color: "#FF0000", width: 6, opacity: 1, dash: "solid" } },
  textBody: null, picture: null
};

describe("picture outline outside the frame", () => {
  it("centers the line on the frame grown by half its width, as Word does", () => {
    const outline = resolveDrawingOutsideOutline(picture)!;
    expect(outline.outset).toBe(3);
    expect(outline.drawing.extent).toEqual({ width: 150, height: 78 });
    expect(outline.drawing.appearance.fill.kind).toBe("none");
    expect(outsetDrawingFrameRect({ x: 72, y: 100, width: 144, height: 72 }, outline.outset))
      .toEqual({ x: 69, y: 97, width: 150, height: 78 });
  });

  it("has no outline without a visible line", () => {
    expect(resolveDrawingOutsideOutline({ ...picture, appearance: { ...picture.appearance,
      stroke: { ...picture.appearance.stroke, kind: "none" } } })).toBeUndefined();
  });

  it("reports the outline's reach around the picture frame", () => {
    expect(mergeDrawingOverflow(undefined, { top: 3, right: 3, bottom: 3, left: 3 }, 3)).toEqual({ top: 6, right: 6, bottom: 6, left: 6 });
    expect(mergeDrawingOverflow({ top: 10, right: 0, bottom: 0, left: 0 }, { top: 3, right: 3, bottom: 3, left: 3 }, 3))
      .toEqual({ top: 10, right: 6, bottom: 6, left: 6 });
  });
});
