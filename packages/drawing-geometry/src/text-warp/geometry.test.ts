import { describe, expect, it } from "vitest";
import {
  drawingTextWarpPresets, placeDrawingWarpGlyphs, projectDrawingWarpOutline, projectDrawingWarpPoint,
  resolveDrawingTextWarp, resolveDrawingWarpShape
} from "./index";

const box = { x: 0, y: 0, width: 400, height: 100 };
const glyphs = Array.from({ length: 10 }, () => ({ line: 0, size: 36, width: 40 }));

describe("DrawingML text geometry", () => {
  it("evaluates the complete preset data, including degenerate adjustment limits", () => {
    expect(new Set(drawingTextWarpPresets).size).toBe(40);
    const counts: Record<number, number> = {};
    for (const preset of drawingTextWarpPresets) {
      const { paths } = resolveDrawingTextWarp({ preset }, 400, 100)!;
      counts[paths.length] = (counts[paths.length] ?? 0) + 1;
      for (const value of [-2147483648, 0, 25000, 2147483647]) {
        const warp = { preset, adjustments: { adj: value, adj1: value, adj2: value } };
        const geometry = resolveDrawingTextWarp(warp, 30, 270)!;
        for (const path of geometry.paths) {
          for (const u of [0, 0.5, 1]) expect(Object.values(path.at(u)).every(Number.isFinite)).toBe(true);
        }
        const shape = resolveDrawingWarpShape(warp);
        if (shape) expect(placeDrawingWarpGlyphs(glyphs, box, shape).every(p =>
          [p.x, p.y, p.a, p.b, p.c, p.d].every(Number.isFinite))).toBe(true);
      }
    }
    expect(counts).toEqual({ 1: 3, 2: 33, 3: 1, 4: 1, 6: 2 });
    for (const preset of ["textNoShape", "textUnknown", "__proto__"]) expect(resolveDrawingTextWarp({ preset }, 1, 1)).toBeUndefined();
    expect(resolveDrawingTextWarp({ preset: "textWave1" }, 0, 1)).toBeUndefined();
  });

  it("keeps the standard cubic controls and both wave guides", () => {
    const base = resolveDrawingTextWarp({ preset: "textWave1" }, 400, 100)!;
    const cubic = base.paths[0]!.segments[1]!;
    if (cubic.kind !== "bezier-curve-to") throw new Error("Expected a cubic segment");
    expect(cubic.control1.x).toBeCloseTo(400 / 3);
    expect(cubic.control1.y).toBeCloseTo(-29.16667);
    expect(cubic.control2.y).toBeCloseTo(54.16667);
    expect(base.paths[0]!.at(0.5).x).toBeCloseTo(200);
    const input = { preset: "textWave1", adjustments: { adj2: 10000, adj1: 50000 } };
    const skew = resolveDrawingTextWarp(input, 400, 100)!;
    expect(skew.paths[0]!.at(0)).toEqual({ x: 0, y: 20 });
    expect(skew.paths[1]!.at(0)).toEqual({ x: 80, y: 80 });
    expect(projectDrawingWarpPoint(skew, 0, 0, 0.25)).toEqual({ x: 20, y: 35 });
    expect(input.adjustments.adj1).toBe(50000);
  });

  it("projects both endpoints and off-curve controls relative to the whole text box", () => {
    const g = resolveDrawingTextWarp({ preset: "textFadeUp", adjustments: { adj: 25000 } }, 400, 100)!;
    const p = projectDrawingWarpOutline(g, 0, { x: 40, y: 10, width: 200, height: 50 }, [
      { kind: "move-to", point: { x: 40, y: 10 } },
      { kind: "quadratic-curve-to", control: { x: 240, y: 10 }, point: { x: 240, y: 60 } },
      { kind: "bezier-curve-to", control1: { x: 140, y: 10 }, control2: { x: 40, y: 35 }, point: { x: 40, y: 60 } },
      { kind: "close-path" }
    ]);
    expect(p).toEqual([
      { kind: "move-to", point: { x: 100, y: 0 } },
      { kind: "quadratic-curve-to", control: { x: 300, y: 0 }, point: { x: 400, y: 100 } },
      { kind: "bezier-curve-to", control1: { x: 200, y: 0 }, control2: { x: 50, y: 50 }, point: { x: 0, y: 100 } },
      { kind: "close-path" }
    ]);
  });

  it("measures the two boundary lengths independently, including folded edges", () => {
    const g = resolveDrawingTextWarp({ preset: "textStop" }, 300, 400)!;
    const length = 2 * Math.hypot(100, 100) + 100;
    expect(g.paths[0]!.length).toBeCloseTo(length);
    const u = Math.hypot(100, 100) / length;
    expect(projectDrawingWarpPoint(g, 0, u, 0).y).toBeCloseTo(0);
    const ring = resolveDrawingTextWarp({ preset: "textRingInside" }, 400, 100)!;
    expect(ring.paths[0]!.at(0.25).x).toBeCloseTo(200, 2);
    expect(ring.paths[0]!.at(0.75).x).toBeCloseTo(200, 2);
    expect(ring.paths[0]!.at(0.75).y).toBeCloseTo(60);
  });

  it("separates path baselines from paired bands and uses the other pour radius", () => {
    const arc = resolveDrawingTextWarp({ preset: "textArchUp", adjustments: { adj: 225 * 60000 } }, 400, 100)!;
    const p = arc.paths[0]!.at(0);
    expect(p.x - 200).toBeCloseTo(p.y - 50);
    const pour = resolveDrawingTextWarp({ preset: "textArchUpPour", adjustments: { adj2: 25000 } }, 400, 100)!;
    expect(projectDrawingWarpPoint(pour, 0, 0.5, 1).y).toBeCloseTo(37.5);
    const [top, mid, bottom] = placeDrawingWarpGlyphs([0,1,2].map(line => ({ line, width: 10, size: 16 })), box,
      resolveDrawingWarpShape({ preset: "textButtonPour" })!);
    expect(top!.y).toBeLessThan(mid!.y);
    expect(bottom!.y).toBeGreaterThan(mid!.y);
  });

  it("retains the full diameter when a can is flattened to a straight line", () => {
    for (const [preset, adj] of [["textCanDown", 0], ["textCanUp", 100000]] as const) {
      const g = resolveDrawingTextWarp({ preset, adjustments: { adj } }, 400, 100)!;
      expect(g.paths.map(path => path.length)).toEqual([400, 400]);
      expect(projectDrawingWarpPoint(g, 0, 0.25, 0.75)).toEqual({ x: 100, y: 75 });
    }
  });

  it("uses the measured ink of the full line, retaining space advances", () => {
    const shape = resolveDrawingWarpShape({ preset: "textFadeUp", adjustments: { adj: 0 } })!;
    const [a, b] = placeDrawingWarpGlyphs([
      { line: 0, size: 30, width: 20, inkAscent: 12, inkDescent: 1 },
      { line: 0, size: 30, width: 10, inkAscent: 0, inkDescent: 0 },
      { line: 0, size: 30, width: 10, inkAscent: 10, inkDescent: 4 }
    ], box, shape);
    expect(a!.y).toBeCloseTo(75);
    expect(a!.d).toBeCloseTo(100 / 16);
    expect(b!.x).toBeCloseTo(250);
  });

  it("balances wide and narrow edges without changing the baseline anchor", () => {
    const shape = resolveDrawingWarpShape({ preset: "textFadeUp", adjustments: { adj: 25000 } })!;
    const [p] = placeDrawingWarpGlyphs(glyphs.map(g => ({ ...g, inkAscent: 28, inkDescent: 0 })), box, shape);
    expect(p!.y).toBeCloseTo(100);
    expect(p!.a).toBeCloseTo(0.75);
  });

  it("respects paragraph centering even on a closed track", () => {
    const shape = resolveDrawingWarpShape({ preset: "textCircle" })!;
    const [p] = placeDrawingWarpGlyphs([{ ...glyphs[0]!, align: "center" }], box, shape);
    expect(p!.x).toBeCloseTo(400, 2);
    expect(p!.y).toBeCloseTo(50, 2);
  });
});

it("distinguishes a track offset from advance and inter-letter spacing", () => {
  const shape = resolveDrawingWarpShape({ preset: "textButton" })!;
  const row = [0, 1, 2].map(line => ({ line, width: 20, size: 14, align: "center" as const }));
  const placed = placeDrawingWarpGlyphs([row[0]!, { ...row[1]!, trackOffset: 2 }, { ...row[1]!, spacingBefore: -4 }, row[2]!], box, shape);
  // The two natural 20-unit advances occupy 36. Only the first ink moves by 2.
  expect(placed[1]!.x).toBeCloseTo(194);
  expect(placed[2]!.x).toBeCloseTo(208);
  expect(placed[0]!.x).toBeCloseTo(200);
  expect(placed[3]!.x).toBeCloseTo(200);
});
