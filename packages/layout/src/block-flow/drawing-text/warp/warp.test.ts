import { describe, expect, it } from "vitest";
import type { QuireDisplayCommand } from "@quirekit/renderer";
import { paintQuireStoryGlyphCommands, placeQuireWarpGlyphs, resolveQuireStoryGlyphPaint, resolveQuireTextWarpShape } from "./index";

/**
 * @param segments - Closed contours of straight and curved edges.
 * @returns Sign of the area each contour encloses, by its end points.
 */
function windings(segments: Extract<QuireDisplayCommand, { kind: "path" }>["segments"]): number[] {
  const signs: number[] = [];
  let points: { x: number; y: number }[] = [];
  for (const segment of segments) {
    if (segment.kind === "close-path") {
      const doubled = points.reduce((sum, p, i) => {
        const q = points[(i + 1) % points.length]!;
        return sum + p.x * q.y - q.x * p.y;
      }, 0);
      signs.push(Math.sign(doubled));
      points = [];
    } else points.push(segment.point);
  }
  return signs;
}

const area = { x: 0, y: 0, width: 200, height: 100 };
const glyphs = [0, 1, 2, 3, 4].map(() => ({ line: 0, width: 20, size: 20 }));

describe("text warp", () => {
  it("keeps straight presets and unknown names unbent", () => {
    expect(resolveQuireTextWarpShape("textNoShape", undefined)).toBeUndefined();
    expect(resolveQuireTextWarpShape("textUnknown", undefined)).toBeUndefined();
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

  it("leaves out proofing marks and underlines of the straight text", () => {
    const glyph = { id: "t0", kind: "text", text: "拱", font: "20px sans-serif", fillStyle: "#000",
      rect: { x: 0, y: 0, width: 20, height: 24 }, origin: { x: 0, y: 18 } } as QuireDisplayCommand;
    const mark = { id: "run-0:text-decoration-0", kind: "line", from: { x: 0, y: 20 }, to: { x: 20, y: 20 }, strokeStyle: "red", lineWidth: 1 } as QuireDisplayCommand;
    const clip = { id: "clip", kind: "clip", rect: area, commands: [glyph, mark] } as QuireDisplayCommand;
    const ids = (preset: string) => JSON.stringify(paintQuireStoryGlyphCommands([clip], { kind: "warp", warp: { preset } }, area));
    expect(ids("textArchUp")).toContain("t0:warp");
    expect(ids("textArchUp")).not.toContain("text-decoration");
    expect(ids("textNoShape")).toContain("text-decoration");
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
  const ring = clip.commands[0];
  expect(ring).toMatchObject({ kind: "path", range: { from: 0, to: 4 } });
  // The back of the ring is mirrored: its winding cancels the front's where they cross.
  if (ring?.kind !== "path") throw new Error("Missing ring");
  expect(ring.fillRule).toBeUndefined();
  expect(new Set(windings(ring.segments)).size).toBe(2);
  const color = commands.map((c, i) => i === 1 ? { ...c, fillStyle: "#900" } : c);
  const split = paintQuireStoryGlyphCommands(color, paint, area, () => ink);
  expect(split.length).toBeGreaterThanOrEqual(3);
  expect(split[1]).toMatchObject({ fillStyle: "#900" });
  const nested = paintQuireStoryGlyphCommands([commands[0]!, { kind: "clip", rect: area, id: "nest", commands: commands.slice(1) }], paint, area, () => ink);
  expect(nested.map(c => c.kind)).toEqual(["path", "clip"]);
});

describe("stretched envelopes", () => {
  const commands: QuireDisplayCommand[] = [..."OXO"].map((text, i) => ({
    id: text + i, kind: "text", text, font: "20px sans-serif", fillStyle: "#045", range: { from: i, to: i + 1 },
    rect: { x: 60 + i * 10, y: 0, width: 20, height: 24 }, origin: { x: 60 + i * 10, y: 18 }
  }));
  const ink = [
    { kind: "move-to", point: { x: 0, y: 0 } }, { kind: "line-to", point: { x: 0, y: -14 } },
    { kind: "line-to", point: { x: 20, y: -14 } }, { kind: "line-to", point: { x: 20, y: 0 } }, { kind: "close-path" }
  ] as const;

  it.each(["textPlain", "textWave1"] as const)("fills the text area with %s", (preset) => {
    const [path] = paintQuireStoryGlyphCommands(commands, resolveQuireStoryGlyphPaint({ warp: { preset } }), area, () => ink);
    if (path?.kind !== "path") throw new Error("Missing path");
    expect(path.rect.x).toBeCloseTo(0);
    expect(path.rect.width).toBeCloseTo(200);
    if (preset === "textPlain") expect(path.rect).toMatchObject({ y: 0, height: 100 });
    // Touching letters stay solid: they wind alike.
    expect(path.fillRule).toBeUndefined();
    expect(new Set(windings(path.segments)).size).toBe(1);
  });

  it("keeps the width of lines that do not wrap", () => {
    const paint = resolveQuireStoryGlyphPaint({ warp: { preset: "textPlain" }, preserveInlineExtent: true });
    const [path] = paintQuireStoryGlyphCommands(commands, paint, area, () => ink);
    if (path?.kind !== "path") throw new Error("Missing path");
    expect(path.rect).toMatchObject({ x: 60, width: 40, y: 0, height: 100 });
  });
});
