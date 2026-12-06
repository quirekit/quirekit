import { describe, expect, it } from "vitest";
import type { QuireTextFragment } from "../../text";
import { resolveQuireTextBorderStrokes } from "./text-border";
import type { QuireBorderBoxEdge } from "./types";

const single: QuireBorderBoxEdge = { style: "single", lineWidth: 1, space: 0 };

/**
 * @param x - Left edge. @param width - Advance. @param ascent - Run ascent. @param border - Optional border.
 * @returns A minimal fragment on the line whose baseline is 20.
 */
function fragment(x: number, width: number, ascent: number, border?: QuireBorderBoxEdge): QuireTextFragment {
  return { id: `f${x}`, text: "x", range: { from: x, to: x + 1 }, rect: { x, y: 0, width, height: 26 }, font: "14px serif",
    baseline: 20, lineHeight: 26, runAscent: ascent, runDescent: 4, caretStops: [],
    ...(border === undefined ? {} : { textBorder: border }) } as unknown as QuireTextFragment;
}

describe("resolveQuireTextBorderStrokes", () => {
  it("joins touching fragments with an equal border into one box spanning the tallest run", () => {
    const line = [fragment(0, 10, 14), fragment(10, 30, 14, single), fragment(40, 20, 12, { ...single }), fragment(60, 5, 14)];
    const first = resolveQuireTextBorderStrokes(line, 1);
    const second = resolveQuireTextBorderStrokes(line, 2);
    expect(first.map(stroke => stroke.side)).toEqual(["top", "bottom", "left"]);
    expect(second.map(stroke => stroke.side)).toEqual(["top", "bottom", "right"]);
    // Both share the top line of the taller run: baseline 20 minus ascent 14, half a line out.
    expect(first[0]!.from.y).toBe(5.5);
    expect(second[0]!.from.y).toBe(5.5);
    expect(second[0]!.to.x).toBe(61);
    expect(resolveQuireTextBorderStrokes(line, 0)).toEqual([]);
  });

  it("closes the box where the border changes or the line breaks", () => {
    const red = { ...single, strokeStyle: "#ff0000" };
    const line = [fragment(0, 10, 14, single), fragment(10, 10, 14, red)];
    expect(resolveQuireTextBorderStrokes(line, 0).map(stroke => stroke.side)).toEqual(["top", "bottom", "left", "right"]);
    const wrapped = [fragment(0, 10, 14, single), { ...fragment(0, 10, 14, single), baseline: 46 }];
    expect(resolveQuireTextBorderStrokes(wrapped, 1).map(stroke => stroke.side)).toEqual(["top", "bottom", "left", "right"]);
  });

  it("paints both lines of a double border outside the text", () => {
    const strokes = resolveQuireTextBorderStrokes([fragment(0, 10, 14, { style: "double", lineWidth: 1, space: 0 })], 0);
    expect(strokes.filter(stroke => stroke.side === "top").map(stroke => stroke.from.y)).toEqual([5.5, 3.5]);
  });
});
