import { describe, expect, it } from "vitest";
import type { QuireDisplayCommand } from "@quirekit/renderer";
import { paintQuireStoryGlyphCommands, placeQuireWarpGlyphs, resolveQuireTextWarpShape } from "./index";

const area = { x: 0, y: 0, width: 200, height: 100 };
const glyphs = [0, 1, 2, 3, 4].map(() => ({ line: 0, width: 20, size: 20 }));

describe("text warp", () => {
  it("keeps straight presets and unknown names unbent", () => {
    expect(resolveQuireTextWarpShape("textNoShape", undefined)).toBeUndefined();
    expect(resolveQuireTextWarpShape("textPlain", undefined)).toBeUndefined();
  });

  it("raises the middle of an arch above its ends and turns the ends outwards", () => {
    const placed = placeQuireWarpGlyphs(glyphs, area, resolveQuireTextWarpShape("textArchUp", undefined)!);
    expect(placed[2]!.y).toBeLessThan(placed[0]!.y);
    expect(placed[2]!.y).toBeLessThan(placed[4]!.y);
    expect(placed[0]!.angle).toBeLessThan(0);
    expect(placed[4]!.angle).toBeGreaterThan(0);
    expect(placed[2]!.angle).toBeCloseTo(0, 1);
  });

  it("lifts the first half of wave 1 and drops the second, shearing glyphs across the full width", () => {
    const placed = placeQuireWarpGlyphs(glyphs, area, resolveQuireTextWarpShape("textWave1", undefined)!);
    expect(placed[1]!.y).toBeLessThan(placed[3]!.y);
    expect(placed.every((glyph) => glyph.shear && glyph.scaleX === 2)).toBe(true);
  });

  it("wraps each glyph command in a transformed clip", () => {
    const commands: QuireDisplayCommand[] = ["拱", "形"].map((text, index) => ({
      id: `t${index}`, kind: "text", text, font: "20px sans-serif", fillStyle: "#000",
      rect: { x: index * 20, y: 0, width: 20, height: 24 }, origin: { x: index * 20, y: 18 }
    }) as QuireDisplayCommand);
    const painted = paintQuireStoryGlyphCommands(commands, { kind: "warp", warp: { preset: "textArchUp" } }, area);
    expect(painted.map((command) => command.kind)).toEqual(["clip", "clip"]);
    expect(painted[0]!.kind === "clip" && painted[0]!.transform).toBeTruthy();
  });
});
