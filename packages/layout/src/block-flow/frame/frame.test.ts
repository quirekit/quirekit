import { describe, expect, it } from "vitest";
import { applyQuireBlockFrame, resolveQuireFrameInterval } from "./frame";
import { advanceQuireBlockFlowCursor, placeQuireBlockFlowChild } from "./cursor";
import type { QuireBlockFrameSpec, QuireFramedBlockInput } from "./types";

const spec = (horizontal: QuireBlockFrameSpec["horizontal"], wrap: QuireBlockFrameSpec["wrap"] = "around"): QuireBlockFrameSpec =>
  ({ key: "f", horizontal, offsetY: 6, wrap, clearance: { inline: 4, block: 2 } });
const fragment = (x: number, y: number, width: number) => ({ rect: { x, y, width, height: 20 }, lineHeight: 20 });

describe("paragraph frames", () => {
  it("resolves fixed frame intervals by offset or alignment", () => {
    expect(resolveQuireFrameInterval(spec({ align: "end", width: 100 }), 400)).toEqual({ start: 300, width: 100 });
    expect(resolveQuireFrameInterval(spec({ align: "center", width: 100 }), 400)).toEqual({ start: 150, width: 100 });
    expect(resolveQuireFrameInterval(spec({ offset: 40, width: 100 }), 400)).toEqual({ start: 40, width: 100 });
    expect(resolveQuireFrameInterval(spec({ align: "end" }), 400)).toBeUndefined();
  });

  it("declares the clearance-expanded frame as an exclusion and keeps its own lines", () => {
    const input: QuireFramedBlockInput = { id: "p", minHeight: 20, textFragments: [fragment(360, 0, 40)], textFlowReflow: {}, layoutSignature: "s" };
    const framed = applyQuireBlockFrame(input, spec({ align: "end" }), 400);
    expect(framed.textFlowReflow).toBeUndefined();
    expect(framed.frame).toEqual({ key: "f", offsetY: 6 });
    expect(framed.localFlowExclusions).toEqual([expect.objectContaining({
      rect: { x: 356, y: -2, width: 48, height: 24 },
      geometry: expect.objectContaining({ kind: "rectangle", side: "both" })
    })]);
    // Framing a cached input again replaces its frame instead of adding another.
    const again = applyQuireBlockFrame(framed, spec({ align: "end" }), 400);
    expect(again.localFlowExclusions).toHaveLength(1);
    expect(again.layoutSignature).toBe("s|frame:f:400");
  });

  it("starts a frame sized to its content at its anchored edge, keeping the paragraph's indentation inside", () => {
    // A drop cap with a first-line indent: the glyph sits 14px in, the frame still starts at the flow start.
    const input: QuireFramedBlockInput = { id: "p", textFragments: [fragment(14, 0, 40)] };
    expect(applyQuireBlockFrame(input, spec({ align: "start" }), 400).localFlowExclusions?.[0]?.rect)
      .toEqual({ x: -4, y: -2, width: 62, height: 24 });
    expect(applyQuireBlockFrame(input, spec({ offset: 10 }), 400).localFlowExclusions?.[0]?.rect.x).toBe(6);
  });

  it("hangs a frame before the flow's start edge and moves its text only once", () => {
    // A drop cap in the margin: its letter ends the clearance (4px) before the text.
    const input: QuireFramedBlockInput = { id: "p", textFragments: [{ ...fragment(0, 0, 40), id: "f", text: "A", caretStops: [] } as never] };
    const hung = applyQuireBlockFrame(input, spec({ align: "before" }), 400);
    expect(hung.textFragments?.[0]?.rect.x).toBe(-44);
    expect(hung.frame).toEqual({ key: "f", offsetY: 6, offsetX: -44 });
    expect(applyQuireBlockFrame(hung, spec({ align: "before" }), 400).textFragments?.[0]?.rect.x).toBe(-44);
    expect(applyQuireBlockFrame(hung, spec({ align: "start" }), 400).textFragments?.[0]?.rect.x).toBe(0);
  });

  it("uses a row band when no text may sit beside the frame and honours the height rule", () => {
    const input: QuireFramedBlockInput = { id: "p", textFragments: [fragment(0, 0, 50)] };
    const framed = applyQuireBlockFrame(input, { ...spec({ offset: 0, width: 200 }, "band"), height: { value: 60, rule: "atLeast" } }, 400);
    expect(framed.localFlowExclusions?.[0]?.geometry.kind).toBe("block-band");
    expect(framed.localFlowExclusions?.[0]?.rect.height).toBe(64);
  });

  it("reaches just past its end when it holds a line starting exactly there", () => {
    const input: QuireFramedBlockInput = { id: "p", textFragments: [fragment(0, 0, 40)] };
    const held = applyQuireBlockFrame(input, { ...spec({ align: "start" }), holdsTouchingLine: true }, 400).localFlowExclusions?.[0];
    expect(held?.rect.height).toBeCloseTo(24.01, 6);
    expect(held?.geometry).toEqual(expect.objectContaining({ clearance: expect.objectContaining({ blockEnd: 2.01 }) }));
  });

  it("stacks a frame's blocks and leaves the text flow where it was", () => {
    const range = { from: 0, to: 1 };
    const frameA = { id: "a", range, frame: { key: "f", offsetY: 10 } };
    const frameB = { id: "b", range, frame: { key: "f", offsetY: 10 } };
    const body = { id: "c", range };
    let cursor = { y: 100 };
    const a = placeQuireBlockFlowChild(cursor, frameA);
    expect(a).toBe(110);
    cursor = advanceQuireBlockFlowCursor(cursor, frameA, a, 20, 0);
    const b = placeQuireBlockFlowChild(cursor, frameB);
    expect(b).toBe(130);
    cursor = advanceQuireBlockFlowCursor(cursor, frameB, b, 20, 0);
    expect(placeQuireBlockFlowChild(cursor, body)).toBe(100);
  });
});
