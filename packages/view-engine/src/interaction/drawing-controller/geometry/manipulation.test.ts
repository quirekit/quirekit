import { describe, expect, it } from "vitest";
import { createQuireDrawingManipulationTrack } from "./manipulation";

const frame = { rect: { x: 32, y: 70, width: 480, height: 288 }, rotation: 0 };
const resizePolicy = { minimumExtent: { width: 120, height: 120 }, maximumExtent: { width: 2000, height: 2000 },
  extentStep: 1, preserveOrigin: true };

describe("drawing manipulation tracks", () => {
  it.each(["north-west", "north", "north-east", "east", "south-east", "south", "south-west", "west"] as const)(
    "keeps the inline origin and quantizes %s preview and commit alike", (handle) => {
      const track = createQuireDrawingManipulationTrack("resize", frame, { x: 0, y: 0 },
        { x: 40.43, y: 30.72 }, handle, false, resizePolicy);
      expect(track.previewFrame.rect.x).toBe(32);
      expect(track.previewFrame.rect.y).toBe(70);
      expect(Number.isInteger(track.previewFrame.rect.width)).toBe(true);
      expect(Number.isInteger(track.previewFrame.rect.height)).toBe(true);
    });
  it("clamps both extremes before fixing origin, including proportionate resizing", () => {
    const small = createQuireDrawingManipulationTrack("resize", frame, { x: 0, y: 0 },
      { x: -4000, y: -4000 }, "south-east", false, resizePolicy);
    expect(small.previewFrame.rect).toEqual({ x: 32, y: 70, width: 120, height: 120 });
    const large = createQuireDrawingManipulationTrack("resize", frame, { x: 0, y: 0 },
      { x: 4000, y: 4000 }, "south-east", true, resizePolicy);
    expect(large.previewFrame.rect).toEqual({ x: 32, y: 70, width: 2000, height: 1200 });
  });
});
