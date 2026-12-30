import { describe, expect, it } from "vitest";
import type { OFDSceneText } from "../types";
import { positionOFDGlyphs } from "./position";

/**
 * Supplies typed resolved text for glyph-position regression cases.
 * @param changes - Feature-specific replacement fields.
 * @returns Independent resolved text object.
 */
function text(changes: Partial<OFDSceneText> = {}): OFDSceneText {
  return { kind: "text", boundary: { x: 0, y: 0, width: 30, height: 10 }, ctm: [1, 0, 0, 1, 0, 0],
    paint: { fill: "black", stroke: "none", lineWidth: 0.3, dash: [], dashOffset: 0, cap: "butt", join: "miter", miterLimit: 4, fillRule: "nonzero", opacity: 1 },
    clips: [], font: { id: "font", name: "Fixture" }, size: 5, horizontalScale: 1, charDirection: 0,
    codes: [{ text: "A😀B", x: 1, y: 5, deltaX: [3, 4] }], glyphTransforms: [], ...changes };
}

describe("positioned OFD glyphs", () => {
  it("keeps complete one-to-one glyph mappings across explicitly positioned lines", () => {
    const value = text({ codes: [{ text: "AB", x: 0, y: 4, deltaX: [3] }, { text: "C", x: 1, y: 9 }],
      glyphTransforms: [{ codePosition: 0, codeCount: 3, glyphs: [7, 8, 9] }] });
    expect(positionOFDGlyphs(value)).toMatchObject([{ text: "A", glyphId: 7, x: 0, y: 4 },
      { text: "B", glyphId: 8, x: 3, y: 4 }, { text: "C", glyphId: 9, x: 1, y: 9 }]);
  });
  it("advances by natural widths only where a TextCode positions nothing itself", () => {
    const advance = (glyph: { text: string }) => glyph.text === "W" ? 4 : 2;
    const value = text({ codes: [{ text: "WAB", x: 1, y: 5 }, { text: "竖排", x: 0, y: 10, deltaY: [5] }, { text: "CD", x: 0, y: 20, deltaX: [3] }] });
    expect(positionOFDGlyphs(value, advance).map(glyph => [glyph.text, glyph.x, glyph.y])).toEqual([
      ["W", 1, 5], ["A", 5, 5], ["B", 7, 5], ["竖", 0, 10], ["排", 0, 15], ["C", 0, 20], ["D", 3, 20]]);
    // Without a measure, the standard's literal reading leaves the glyphs on one origin.
    expect(positionOFDGlyphs(value).slice(0, 3).map(glyph => glyph.x)).toEqual([1, 1, 1]);
  });

  it("counts Unicode scalars independently of UTF-16 code units", () => {
    expect(positionOFDGlyphs(text())).toEqual([
      { text: "A", sourceIndex: 0, x: 1, y: 5 }, { text: "😀", sourceIndex: 1, x: 4, y: 5 },
      { text: "B", sourceIndex: 2, x: 8, y: 5 }
    ]);
  });

  it("applies one-to-many glyph mappings before interpreting displacements", () => {
    const value = text({ codes: [{ text: "AB", x: 0, y: 5, deltaX: [2, 3] }],
      glyphTransforms: [{ codePosition: 0, codeCount: 1, glyphs: [10, 11] }] });
    expect(positionOFDGlyphs(value)).toMatchObject([
      { text: "A", glyphId: 10, x: 0, y: 5 }, { text: "A", glyphId: 11, x: 2, y: 5 }, { text: "B", x: 5, y: 5 }
    ]);
  });

  it("keeps mapping offsets global across explicitly positioned runs", () => {
    const value = text({ codes: [{ text: "A", x: 0, y: 5 }, { text: "BC", x: 10, y: 12 }],
      glyphTransforms: [{ codePosition: 1, codeCount: 2, glyphs: [20] }] });
    expect(positionOFDGlyphs(value)).toMatchObject([{ text: "A", x: 0, y: 5 }, { text: "BC", glyphId: 20, x: 10, y: 12 }]);
  });

  it("extends the final displacement independently on both axes and resets for each TextCode", () => {
    const value = text({ codes: [{ text: "A😀BC", x: 1, y: 5, deltaX: [2, 3], deltaY: [1] },
      { text: "DE", x: 10, y: 20, deltaX: [4], deltaY: [0] }] });
    expect(positionOFDGlyphs(value).map(glyph => [glyph.x, glyph.y])).toEqual([[1, 5], [3, 6], [6, 7], [9, 8], [10, 20], [14, 20]]);
  });

  it("consumes only the glyph transitions and leaves empty queues at their origin", () => {
    expect(positionOFDGlyphs(text({ codes: [{ text: "AB", x: 0, y: 5, deltaX: [1, 2] }] })).map(glyph => glyph.x)).toEqual([0, 1]);
    expect(positionOFDGlyphs(text({ codes: [{ text: "AB", x: 2, y: 5, deltaX: [] }] })).map(glyph => glyph.x)).toEqual([2, 2]);
  });

  it("uses the same retained delta for expanded glyph mappings without adding nominal width", () => {
    const value = text({ codes: [{ text: "AB", x: 0, y: 5, deltaX: [2] }],
      glyphTransforms: [{ codePosition: 0, codeCount: 1, glyphs: [10, 11] }] });
    expect(positionOFDGlyphs(value).map(({ x, sourceIndex }) => [x, sourceIndex])).toEqual([[0, 0], [2, 0], [4, 1]]);
  });

  it("rejects two different glyph assignments to one scalar and invalid measurements", () => {
    const value = text({ glyphTransforms: [
      { codePosition: 0, codeCount: 2, glyphs: [1, 2] },
      { codePosition: 1, codeCount: 1, glyphs: [3] }
    ] });
    expect(() => positionOFDGlyphs(value)).toThrow(/重叠/);
    const plain = text({ codes: [{ text: "AB", x: 0, y: 0 }] });
    expect(() => positionOFDGlyphs(plain, () => NaN)).toThrow(/有限/);
  });

  it("rejects non-finite positioning and out-of-range glyph mappings", () => {
    expect(() => positionOFDGlyphs(text({ codes: [{ text: "AB", x: 0, y: 5, deltaX: [Infinity] }] }))).toThrow();
    expect(() => positionOFDGlyphs(text({ glyphTransforms: [{ codePosition: 9, codeCount: 1, glyphs: [2] }] }))).toThrow(/范围/);
  });
});
