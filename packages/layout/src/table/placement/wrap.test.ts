import { describe, expect, it } from "vitest";
import type { QuireTableFloatingPlacement } from "../types";
import { resolveQuireTableFloatingExclusion, resolveQuireTableFloatingFramePosition } from "./wrap";

const frame = { dx: 0, dy: 100, pageRect: { x: 0, y: 0, width: 400, height: 600 }, marginRect: { x: 50, y: 50, width: 300, height: 500 },
  bodyRect: { x: 50, y: 50, width: 300, height: 500 }, pageIndex: 0 };

/** @param alignment - Horizontal alignment in the margin. @param offset - Horizontal offset when unaligned. @returns Text-anchored placement with Word's side distances. */
function placement(alignment: "start" | "end" | null, offset: number | null): QuireTableFloatingPlacement {
  return { horizontal: { reference: "margin", offset, alignment }, vertical: { reference: "text", offset: 8, alignment: null },
    clearances: { top: 2, right: 12, bottom: 4, left: 12 }, wrapMode: null, allowOverlap: false };
}

describe("floating table exclusion", () => {
  it("grows by the distances from text in source-flow coordinates", () => {
    const { rect } = resolveQuireTableFloatingExclusion(placement(null, 100), { x: 50, y: 20, width: 300, height: 0 },
      { x: 50, y: 20, width: 80, height: 40 }, frame);
    expect(rect).toEqual({ x: 138, y: 26, width: 104, height: 46 });
  });

  it("takes the whole side when the gap to the body edge is under 6.35 mm", () => {
    const flow = { x: 50, y: 20, width: 300, height: 0 }, table = { x: 50, y: 20, width: 80, height: 40 };
    expect(resolveQuireTableFloatingExclusion(placement("end", null), flow, table, frame).rect).toMatchObject({ x: 258, width: 92 });
    expect(resolveQuireTableFloatingExclusion(placement("start", null), flow, table, frame).rect).toMatchObject({ x: 50, width: 92 });
    expect(resolveQuireTableFloatingExclusion(placement(null, 20), flow, table, frame).rect).toMatchObject({ x: 50, width: 112 });
  });
});

describe("upright table in vertical text", () => {
  const upright: QuireTableFloatingPlacement = { horizontal: { reference: "text", offset: 0, alignment: null },
    vertical: { reference: "text", offset: 0, alignment: null }, clearances: { top: 0, right: 0, bottom: 0, left: 0 }, wrapMode: "around", allowOverlap: true, upright: true };

  it("excludes its turned box at the start of the anchoring line and sits past the body end", () => {
    const flow = { x: 50, y: 20, width: 300, height: 0 }, table = { x: 50, y: 20, width: 80, height: 40 };
    expect(resolveQuireTableFloatingExclusion(upright, flow, table, frame).rect).toEqual({ x: 50, y: 20, width: 40, height: 80 });
    expect(resolveQuireTableFloatingFramePosition(upright, flow, table, frame)).toEqual({ x: 350, y: 120 });
  });
});
