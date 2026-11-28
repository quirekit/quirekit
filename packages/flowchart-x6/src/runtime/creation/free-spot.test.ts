import type { Graph } from "@antv/x6";
import { describe, expect, it } from "vitest";
import { freeSpot } from "./free-spot";

/** @param boxes - Existing node boxes. @returns The minimal graph surface read by placement. */
function graph(boxes: readonly { x: number; y: number; width: number; height: number }[]): Graph {
  return { getNodes: () => boxes.map(box => ({ getBBox: () => box })) } as unknown as Graph;
}

describe("free spot for shapes added without a position", () => {
  it("keeps the viewport center when it is empty", () => {
    expect(freeSpot(graph([{ x: 500, y: 500, width: 100, height: 60 }]), { x: 0, y: 0 }, { width: 160, height: 64 })).toEqual({ x: -80, y: -32 });
  });
  it("moves to the nearest free slot instead of covering a shape at the center", () => {
    const boxes = [{ x: -80, y: -32, width: 160, height: 64 }];
    const spot = freeSpot(graph(boxes), { x: 0, y: 0 }, { width: 160, height: 64 });
    expect(spot).not.toEqual({ x: -80, y: -32 });
    const overlaps = spot.x < 80 + 24 && spot.x + 160 + 24 > -80 && spot.y < 32 + 24 && spot.y + 64 + 24 > -32;
    expect(overlaps).toBe(false);
    expect(Math.hypot(spot.x + 80, spot.y + 32)).toBeLessThanOrEqual(184 + 1);
  });
});
