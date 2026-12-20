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
    expect(placed.every((glyph) => glyph.shear && glyph.scaleX > 0)).toBe(true);
    const flat = placeQuireWarpGlyphs(glyphs, area, resolveQuireTextWarpShape("textWave1", { adj1: 0 })!);
    expect(flat[0]!.scaleX).toBeCloseTo(2);
    expect(flat[0]!.y).toBeCloseTo(flat[3]!.y);
    expect(placed[0]!.scaleX).not.toBeCloseTo(flat[0]!.scaleX);
  });

  it("keeps horizontal shear when a fitted envelope narrows only at the top", () => {
    const commands: QuireDisplayCommand[] = ["字", "形"].map((text, index) => ({
      id: text, kind: "text", text, font: "20px sans-serif", fillStyle: "#000",
      rect: { x: index * 20, y: 0, width: 20, height: 24 }, origin: { x: index * 20, y: 18 }
    }) as QuireDisplayCommand);
    const result = paintQuireStoryGlyphCommands(commands, { kind: "warp", warp: { preset: "textFadeUp" } }, area);
    expect(result[0]).toMatchObject({ kind: "clip", transform: { c: expect.any(Number) } });
    if (result[0]?.kind === "clip" && result[1]?.kind === "clip") {
      expect(result[0].transform!.c).toBeLessThan(0);
      expect(result[1].transform!.c).toBeGreaterThan(0);
    }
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

it("uses shared contours for a whole envelope or falls back atomically, including nested clips", () => {
  const commands: QuireDisplayCommand[] = ["B", "C"].map((text, index) => ({
    id: text, kind: "text", text, font: "20px sans-serif", fillStyle: "#045",
    paintMode: "fill-stroke", strokeStyle: "red", lineWidth: 1, layer: "content",
    rect: { x: index * 20, y: 0, width: 20, height: 24 }, origin: { x: index * 20, y: 18 }
  }));
  const paint = { kind: "warp", warp: { preset: "textWave1" } } as const;
  const paths = [
    { kind: "move-to", point: { x: 0, y: -10 } },
    { kind: "quadratic-curve-to", control: { x: 12, y: -6 }, point: { x: 20, y: 0 } },
    { kind: "close-path" }
  ] as const;
  const batch: QuireDisplayCommand[] = [{ kind: "clip", rect: area, id: "inner", commands }];
  const [clip] = paintQuireStoryGlyphCommands(batch, paint, area, () => paths);
  const projected = clip?.kind === "clip" ? clip.commands[0] : undefined;
  expect(projected).toMatchObject({ kind: "path", fillStyle: "#045", strokeStyle: "red", lineWidth: 1 });
  if (projected?.kind !== "path") throw new Error("Missing projected ink");
  // Both the curved stroke and its straight closing edge span the wave.
  const ops = projected.segments.map(s => s.kind);
  expect(ops[0]).toBe("move-to");
  expect(ops.filter(kind => kind === "quadratic-curve-to").length).toBeGreaterThan(1);
  expect(ops.at(-2)).toBe("line-to");
  expect(ops.at(-1)).toBe("close-path");
  expect(ops.filter(kind => kind === "close-path")).toHaveLength(1);
  const fallback = paintQuireStoryGlyphCommands(commands, paint, area, ({ text }) => text === "C" ? undefined : paths);
  expect(fallback.map(c => c.kind)).toEqual(["clip", "clip"]);
});

it("combines the overlapping ink of one ring inside each clip without swallowing other paint", () => {
  const commands: QuireDisplayCommand[] = [..."RING"].map((text, i) => ({
    id: text, kind: "text", text, font: "20px sans-serif", fillStyle: "#045", range: { from: i, to: i + 1 },
    rect: { x: i * 20, y: 0, width: 20, height: 24 }, origin: { x: i * 20, y: 18 }
  }));
  const paint = { kind: "warp", warp: { preset: "textRingInside" } } as const;
  const ink = [
    { kind: "move-to", point: { x: 0, y: 0 } }, { kind: "line-to", point: { x: 0, y: -18 } },
    { kind: "line-to", point: { x: 20, y: -18 } }, { kind: "line-to", point: { x: 20, y: 0 } }, { kind: "close-path" }
  ] as const;
  const [clip] = paintQuireStoryGlyphCommands([{ kind: "clip", rect: area, id: "inner", commands }], paint, area, () => ink);
  if (clip?.kind !== "clip") throw new Error("Missing clip");
  expect(clip.commands).toHaveLength(1);
  expect(clip.commands[0]).toMatchObject({ kind: "path", fillRule: "evenodd", range: { from: 0, to: 4 } });
  const color = commands.map((c, i) => i === 1 ? { ...c, fillStyle: "#900" } : c);
  const split = paintQuireStoryGlyphCommands(color, paint, area, () => ink);
  expect(split.length).toBeGreaterThanOrEqual(3);
  expect(split[1]).toMatchObject({ fillStyle: "#900" });
  const nested = paintQuireStoryGlyphCommands([commands[0]!, { kind: "clip", rect: area, id: "nest", commands: commands.slice(1) }], paint, area, () => ink);
  expect(nested.map(c => c.kind)).toEqual(["path", "clip"]);
});
