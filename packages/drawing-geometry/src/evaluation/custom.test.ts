import { describe, expect, it } from "vitest";
import { resolveDrawingCustomGeometry, resolveDrawingPreset, type DrawingCustomGeometry } from "../index";

/** @param paths - Path commands with the shape's own coordinate space. @param guides - Ordered guide list. @returns Minimal program. */
function program(paths: DrawingCustomGeometry["paths"], guides: DrawingCustomGeometry["guides"] = []): DrawingCustomGeometry {
  return { adjustments: [], guides, paths };
}

describe("custom geometry programs", () => {
  it("evaluates literal paths regardless of unrelated connection-site guides", () => {
    const geometry = resolveDrawingCustomGeometry(program(
      [{ width: "685800", height: "542925", fill: "norm", stroke: true,
        commands: [["M", "170741", "1883"], ["L", "0", "266700"], ["L", "685800", "542925"], ["Z"]] }],
      [["connsiteX0", "*/ 152400 w 685800"], ["connsiteY0", "*/ 0 h 542925"]],
    ), 569595, 540385);
    const [path] = geometry.paths;
    expect(path).toMatchObject({ width: 685800, height: 542925, fill: true, fillMode: "norm", stroke: true });
    expect(path!.segments).toEqual([
      { kind: "move-to", point: { x: 170741, y: 1883 } },
      { kind: "line-to", point: { x: 0, y: 266700 } },
      { kind: "line-to", point: { x: 685800, y: 542925 } },
      { kind: "close-path" },
    ]);
    expect(geometry.textRect).toEqual({ left: 0, top: 0, right: 1, bottom: 1 });
  });

  it("resolves coordinates, arcs and the text rectangle through ordered guides", () => {
    const geometry = resolveDrawingCustomGeometry({
      adjustments: [["adj", "val 25000"]],
      guides: [["inset", "*/ ss adj 100000"], ["right", "+- r 0 inset"]],
      textRect: ["inset", "t", "right", "b"],
      paths: [{ width: null, height: null, fill: "darken", stroke: false,
        commands: [["M", "inset", "vc"], ["A", "wd4", "hd2", "cd2", "cd4"], ["L", "right", "b"]] }],
    }, 400, 200);
    const [path] = geometry.paths;
    expect(path).toMatchObject({ width: 400, height: 200, fill: true, fillMode: "darken", stroke: false });
    expect(path!.segments[0]).toEqual({ kind: "move-to", point: { x: 50, y: 100 } });
    expect(path!.segments.at(-1)).toEqual({ kind: "line-to", point: { x: 350, y: 200 } });
    expect(path!.segments.some(segment => segment.kind === "bezier-curve-to")).toBe(true);
    expect(geometry.textRect).toEqual({ left: 0.125, top: 0, right: 0.875, bottom: 1 });
  });

  it("matches the preset result when given the same program", () => {
    const custom = resolveDrawingCustomGeometry({
      adjustments: [], guides: [],
      paths: [{ width: null, height: null, fill: "norm", stroke: true,
        commands: [["M", "l", "t"], ["L", "r", "t"], ["L", "r", "b"], ["L", "l", "b"], ["Z"]] }],
    }, 120, 80);
    expect(custom.paths[0]!.segments).toEqual(resolveDrawingPreset("rect", 120, 80).paths[0]!.segments);
  });

  it("collapses an axis whose declared path extent is zero", () => {
    const geometry = resolveDrawingCustomGeometry(program([{ width: "0", height: "100", fill: "none", stroke: true,
      commands: [["M", "40", "0"], ["L", "40", "100"]] }]), 0, 100);
    const [path] = geometry.paths;
    expect(path!.width).toBeGreaterThan(0);
    expect(path!.segments).toEqual([
      { kind: "move-to", point: { x: 0, y: 0 } },
      { kind: "line-to", point: { x: 0, y: 100 } },
    ]);
  });

  it("rejects unknown operators, undefined names and empty programs", () => {
    const square = (x: string): DrawingCustomGeometry["paths"] => [{ width: null, height: null, fill: "norm", stroke: true,
      commands: [["M", x, "0"], ["L", "w", "h"]] }];
    expect(() => resolveDrawingCustomGeometry(program(square("g"), [["g", "exp w 2"]]), 10, 10)).toThrow(RangeError);
    expect(() => resolveDrawingCustomGeometry(program(square("missing")), 10, 10)).toThrow(RangeError);
    expect(() => resolveDrawingCustomGeometry(program([]), 10, 10)).toThrow(RangeError);
    expect(() => resolveDrawingCustomGeometry(program(square("0")), -1, 10)).toThrow(RangeError);
  });
});
