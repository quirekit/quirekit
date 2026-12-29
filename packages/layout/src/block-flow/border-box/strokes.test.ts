import { describe, expect, it } from "vitest";
import { resolveQuireBorderBoxEdgeWidth, resolveQuireBorderBoxStrokes } from "./strokes";

const rect = { x: 100, y: 100, width: 200, height: 50 };
/** 0.75 pt in CSS pixels. */
const point = 1;

describe("resolveQuireBorderBoxStrokes", () => {
  it("draws a double border as two lines of the nominal width with an equal gap", () => {
    const edge = { style: "double", lineWidth: 1, space: 2 };
    const strokes = resolveQuireBorderBoxStrokes({ bottom: edge }, rect);
    expect(strokes.map(({ lineWidth, from }) => [lineWidth, from.y])).toEqual([[1, 152.5], [1, 154.5]]);
    expect(resolveQuireBorderBoxEdgeWidth(edge)).toBe(3);
  });

  it("puts the thick line of a thin-thick page border outside on every side", () => {
    const thinThick = { style: "thinThickSmallGap", lineWidth: 4, space: 0 };
    const thickThin = { style: "thickThinSmallGap", lineWidth: 4, space: 0 };
    const strokes = resolveQuireBorderBoxStrokes({ top: thinThick, left: thinThick, bottom: thickThin, right: thickThin }, rect);
    const of = (side: string) => strokes.filter(stroke => stroke.side === side).map(({ lineWidth, from }) =>
      [lineWidth, side === "top" || side === "bottom" ? from.y : from.x]);
    // From the box outwards: 0.75 pt thin line, 0.75 pt gap, then the thick line.
    expect(of("top")).toEqual([[point, 100 - point / 2], [4, 100 - 2 * point - 2]]);
    expect(of("bottom")).toEqual([[point, 150 + point / 2], [4, 150 + 2 * point + 2]]);
    expect(of("left")).toEqual([[point, 100 - point / 2], [4, 100 - 2 * point - 2]]);
    expect(of("right")).toEqual([[point, 300 + point / 2], [4, 300 + 2 * point + 2]]);
    expect(resolveQuireBorderBoxEdgeWidth(thinThick)).toBeCloseTo(4 + 2 * point);
  });

  it.each([
    ["thinThickMediumGap", 8], ["thickThinMediumGap", 8], ["thinThickThinMediumGap", 12],
    ["thinThickLargeGap", 7], ["thickThinLargeGap", 7], ["thinThickThinLargeGap", 12]
  ] as const)("fills Word's measured width with the lines of %s", (style, width) => {
    const edge = { style, lineWidth: 4, space: 0 };
    expect(resolveQuireBorderBoxEdgeWidth(edge)).toBe(width);
    const widths = resolveQuireBorderBoxStrokes({ top: edge }, rect).map(stroke => stroke.lineWidth);
    const [thin, thick] = style.endsWith("MediumGap") ? [2, 4] : [1, 2];
    expect(widths).toEqual(style.startsWith("thickThin") ? [thick, thin] : style.startsWith("thinThickThin") ? [thin, thick, thin] : [thin, thick]);
  });

  it("closes the corners line by line", () => {
    const edge = { style: "double", lineWidth: 1, space: 0 };
    const [inner, outer] = resolveQuireBorderBoxStrokes({ top: edge, left: edge }, rect);
    expect(inner!.from.x).toBe(99);
    expect(outer!.from.x).toBe(97);
  });
});
