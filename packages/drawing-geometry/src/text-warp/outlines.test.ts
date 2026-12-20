import { describe, expect, it } from "vitest";
import { readDrawingWarpInk, resolveDrawingTextWarp, projectDrawingWarpGlyphs, measureDrawingWarpInk, traceDrawingWarpInk } from "./index";

/** @param width - Ink width. @returns Baseline-aligned closed rectangle. */
function contour(width: number) {
  return [
    { kind: "move-to", point: { x: 0, y: -10 } },
    { kind: "line-to", point: { x: width, y: -10 } },
    { kind: "line-to", point: { x: width, y: 0 } },
    { kind: "line-to", point: { x: 0, y: 0 } }, { kind: "close-path" }
  ] as const;
}

describe("positioned WordArt outlines", () => {
  it("measures curve extrema instead of including off-curve control points", () => {
    expect(measureDrawingWarpInk([{ kind: "move-to", point: { x: 0, y: 0 } },
      { kind: "quadratic-curve-to", control: { x: 10, y: 40 }, point: { x: 20, y: 0 } }]))
      .toEqual({ x: 0, y: 0, width: 20, height: 20 });
  });

  it("keeps shared horizontal bounds across unequal rows and independent heights per pair", () => {
    const shape = resolveDrawingTextWarp({ preset: "textDeflateInflate" }, 400, 100)!;
    const result = projectDrawingWarpGlyphs(shape, [
      { line: 0, x: 0, y: 11, width: 100, segments: contour(100) },
      { line: 1, x: 25, y: 28, width: 50, segments: contour(50) }
    ]);
    expect(result?.[0]?.[0]).toMatchObject({ point: { x: 0, y: 0 } });
    expect(result?.[1]).toContainEqual({ kind: "line-to", point: { x: 300, y: 100 } });
  });

  it("preserves leading spaces and the holes of traced ink", () => {
    const shape = resolveDrawingTextWarp({ preset: "textPlain" }, 400, 100)!;
    const result = projectDrawingWarpGlyphs(shape, [
      { line: 0, x: 0, y: 0, width: 25, segments: [] },
      { line: 0, x: 25, y: 0, width: 75, segments: contour(75) }
    ]);
    expect(result?.[1]?.[0]).toMatchObject({ point: { x: 100, y: 0 } });
    const pixels = new Uint8ClampedArray(7 * 7 * 4);
    for (let x = 1; x < 6; x++) for (let y = 1; y < 6; y++) {
      if (x === 1 || y === 1 || x === 5 || y === 5) pixels[(y * 7 + x) * 4 + 3] = 255;
    }
    const segments = traceDrawingWarpInk(pixels, 7, 7);
    expect(segments?.filter(s => s.kind === "close-path")).toHaveLength(2);
    expect(traceDrawingWarpInk(pixels, 19000, 18)).toBeUndefined();
  });
});

it("fits equal-size text to the narrow middle strip instead of stretching the caps to the ellipse ends", () => {
  const shape = resolveDrawingTextWarp({ preset: "textButtonPour" }, 470, 92)!;
  const rows = [50, 46, 45].map((width, line) => ({
    line, x: (50 - width) / 2, y: 20 * line, width, segments: contour(width)
  }));
  const glyphs = projectDrawingWarpGlyphs(shape, rows)!;
  const caps = measureDrawingWarpInk(glyphs[0]!)!;
  const strip = measureDrawingWarpInk(glyphs[1]!)!;
  expect(caps.width).toBeGreaterThan(275);
  expect(caps.width).toBeLessThan(310);
  expect(strip.width).toBeCloseTo(203.516, 2);
  expect(caps.x + caps.width / 2).toBeCloseTo(235);
  expect(measureDrawingWarpInk(glyphs[2]!)!.width).toBeLessThan(caps.width);
});

it("falls back on unavailable font services and rejects non-finite controls before projection", () => {
  const request = { text: "A", size: 20, width: 10, font: "20px Test" };
  expect(readDrawingWarpInk(() => { throw new Error("No local outline"); }, request)).toBeUndefined();
  expect(readDrawingWarpInk(() => [], request)).toBeUndefined();
  expect(measureDrawingWarpInk([
    { kind: "move-to", point: { x: 0, y: 0 } },
    { kind: "quadratic-curve-to", point: { x: 2, y: 3 }, control: { x: NaN, y: 4 } }
  ])).toBeUndefined();
});

it("bends long straight and implicit closing edges into arcs without losing the hole", () => {
  const shape = resolveDrawingTextWarp({ preset: "textArchUpPour" }, 400, 100)!;
  // Leave the upper half ellipse as an implicit closing edge.
  const segments = [
    { kind: "move-to", point: { x: 0, y: 0 } },
    { kind: "line-to", point: { x: 0, y: 10 } },
    { kind: "line-to", point: { x: 100, y: 10 } },
    { kind: "line-to", point: { x: 100, y: 0 } },
    { kind: "close-path" },
    { kind: "move-to", point: { x: 10, y: 1 } },
    { kind: "line-to", point: { x: 90, y: 1 } },
    { kind: "line-to", point: { x: 50, y: 9 } },
    { kind: "close-path" }
  ] as const;
  const [warped] = projectDrawingWarpGlyphs(shape, [{ line: 0, x: 0, y: 0, width: 100, segments }])!;
  const shell = warped!.slice(0, warped!.findIndex(s => s.kind === "close-path"));
  expect(warped!.filter(s => s.kind === "close-path")).toHaveLength(2);
  expect(measureDrawingWarpInk(shell)?.y).toBeCloseTo(0, 2);
  expect(shell.some(s => s.kind !== "close-path" && Math.abs(s.point.y - 25) < 0.01 && Math.abs(s.point.x - 200) < 0.01)).toBe(true);
});

it("limits the expanded contour as a unit even when the input fits", () => {
  const shape = resolveDrawingTextWarp({ preset: "textCirclePour" }, 800, 200)!;
  const segments = Array.from({ length: 1400 }, () => contour(100)).flat();
  const glyph = { line: 0, x: 0, y: 0, width: 100, segments };
  expect(projectDrawingWarpGlyphs(shape, Array(15).fill(glyph))).toBeUndefined();
});
