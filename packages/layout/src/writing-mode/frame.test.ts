import { describe, expect, it } from "vitest";
import {
  mapQuireLogicalPoint,
  mapQuireLogicalRect,
  mapQuirePhysicalPoint,
  mapQuirePhysicalRect,
  resolveQuireWritingModeFrame
} from "./frame";

const physical = { x: 100, y: 50, width: 40, height: 200 };

describe("writing-mode frame", () => {
  it("swaps the logical extent and keeps the physical origin", () => {
    expect(resolveQuireWritingModeFrame(physical, "vertical-rl").logical)
      .toEqual({ x: 100, y: 50, width: 200, height: 40 });
  });

  it("puts the logical start of a right-to-left column at the physical top-right", () => {
    const frame = resolveQuireWritingModeFrame(physical, "vertical-rl");
    expect(mapQuireLogicalPoint(frame, { x: 100, y: 50 })).toEqual({ x: 140, y: 50 });
    // Advancing along the line moves down; advancing across lines moves left.
    expect(mapQuireLogicalPoint(frame, { x: 130, y: 50 })).toEqual({ x: 140, y: 80 });
    expect(mapQuireLogicalPoint(frame, { x: 100, y: 60 })).toEqual({ x: 130, y: 50 });
  });

  it("puts the logical start of a bottom-to-top column at the physical bottom-left", () => {
    const frame = resolveQuireWritingModeFrame(physical, "sideways-lr");
    expect(mapQuireLogicalPoint(frame, { x: 100, y: 50 })).toEqual({ x: 100, y: 250 });
    expect(mapQuireLogicalPoint(frame, { x: 130, y: 50 })).toEqual({ x: 100, y: 220 });
    expect(mapQuireLogicalPoint(frame, { x: 100, y: 60 })).toEqual({ x: 110, y: 250 });
  });

  it.each(["vertical-rl", "sideways-rl", "sideways-lr"] as const)("round-trips points and rects in %s", (mode) => {
    const frame = resolveQuireWritingModeFrame(physical, mode);
    for (const point of [{ x: 100, y: 50 }, { x: 173.25, y: 61.5 }, { x: 300, y: 90 }]) {
      const back = mapQuirePhysicalPoint(frame, mapQuireLogicalPoint(frame, point));
      expect(back.x).toBeCloseTo(point.x, 6);
      expect(back.y).toBeCloseTo(point.y, 6);
    }
    const caret = { x: 120, y: 55, width: 1, height: 18 };
    const mapped = mapQuireLogicalRect(frame, caret);
    expect(mapped.width).toBe(18);
    expect(mapped.height).toBe(1);
    expect(mapQuirePhysicalRect(frame, mapped)).toEqual(caret);
    expect(mapQuireLogicalRect(frame, frame.logical)).toEqual(physical);
  });
});
