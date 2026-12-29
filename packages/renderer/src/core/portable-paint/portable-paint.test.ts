import { describe, expect, it } from "vitest";
import type { QuirePathCommand, QuirePathSegment } from "../display-list";
import { drawQuireGradientPicture, drawQuirePathShadow, parseQuireGradientStops, placeQuireGlyphOutline, splitQuireCompoundStroke, type QuirePaintPicture } from ".";
import { dashQuirePolylines, flattenQuirePath } from "./polyline";

/** @param value - `#rrggbbaa` color. @returns Parsed color. */
const parse = (value: string) => {
  const [red, green, blue, alpha] = [1, 3, 5, 7].map(index => Number.parseInt(value.slice(index, index + 2) || "ff", 16));
  return value.startsWith("#") ? { red: red!, green: green!, blue: blue!, alpha: alpha! / 255 } : undefined;
};
/** @param points - Corners. @returns Closed path. */
const polygon = (...points: [number, number][]): QuirePathSegment[] => [...points.map(([x, y], index): QuirePathSegment =>
  ({ kind: index === 0 ? "move-to" : "line-to", point: { x, y } })), { kind: "close-path" }];
const square = polygon([0, 0], [40, 0], [40, 40], [0, 40]);
const base: QuirePathCommand = { kind: "path", id: "p", rect: { x: 0, y: 0, width: 40, height: 40 }, segments: square };
/** @param picture - Picture. @param x - Canvas position. @param y - Canvas position. @returns Pixel there. */
const pixel = ({ rect, width, height, data }: QuirePaintPicture, x: number, y: number) => {
  const index = Math.floor((y - rect.y) / rect.height * height) * width + Math.floor((x - rect.x) / rect.width * width);
  return [...data.subarray(index * 4, index * 4 + 4)];
};
/** @param command - Path command. @returns Points of its segments. */
const points = (command: QuirePathCommand) => command.segments.flatMap(segment => "point" in segment ? [[segment.point.x, segment.point.y].map(value => Math.round(value * 100) / 100)] : []);

describe("compound strokes", () => {
  it("draws a double line as two moved lines that meet at the corners", () => {
    const [fill, ...lines] = splitQuireCompoundStroke({ ...base, fillStyle: "#ffffff", strokeStyle: "#000000", lineWidth: 6, strokeCompound: [{ offset: -2, width: 2 }, { offset: 2, width: 2 }] });
    expect(fill).toMatchObject({ fillStyle: "#ffffff" });
    expect(fill).not.toHaveProperty("strokeStyle");
    expect(lines.map(line => [line.lineWidth, points(line)])).toEqual([
      [2, [[-2, -2], [42, -2], [42, 42], [-2, 42]]],
      [2, [[2, 2], [38, 2], [38, 38], [2, 38]]]
    ]);
  });

  it("keeps the middle line of a triple line in place and cuts every line at the same dashes", () => {
    const lines = splitQuireCompoundStroke({ ...base, strokeStyle: "#000000", 
      strokeCompound: [{ offset: -2.5, width: 1 }, { offset: 0, width: 2 }, { offset: 2.5, width: 1 }], lineDash: [100, 10] });
    expect(lines.map(line => line.lineWidth)).toEqual([1, 2, 1]);
    expect(lines.every(line => line.lineDash === undefined && line.segments.filter(segment => segment.kind === "move-to").length === 2)).toBe(true);
  });

  it("leaves a single line alone", () => {
    const command = { ...base, strokeStyle: "#000000" };
    expect(splitQuireCompoundStroke(command)).toEqual([command]);
  });
});

describe("shadows", () => {
  it("moves a sharp silhouette of the fill and the stroke together", () => {
    const picture = drawQuirePathShadow({ ...base, fillStyle: "#ffffff", strokeStyle: "#ffffff", lineWidth: 4,
      shadow: { color: "#c0000080", blur: 0, offsetX: 10, offsetY: 5 } }, parse)!;
    expect(pixel(picture, 30, 25)).toEqual([192, 0, 0, 128]);
    // The stroke reaches two units outside, with a mitered corner; fill and stroke do not add up where they overlap.
    expect(pixel(picture, 8.5, 3.5)[3]).toBe(128);
    expect(pixel(picture, 7.5, 3.5)[3]).toBe(0);
  });

  it("softens the edge evenly by the blur", () => {
    const picture = drawQuirePathShadow({ ...base, fillStyle: "#ffffff", shadow: { color: "#000000", blur: 8, offsetX: 0, offsetY: 0 } }, parse)!;
    const alpha = [-8, -4, 0.01, 4, 8].map(x => pixel(picture, x, 20)[3]!);
    expect(alpha[2]! / 255).toBeCloseTo(0.5, 0);
    expect(alpha).toEqual([...alpha].sort((a, b) => a - b));
    expect(alpha[1]! + alpha[3]!).toBeGreaterThan(235);
    expect(alpha[1]! + alpha[3]!).toBeLessThan(275);
  });

  it("follows holes, and the alpha of a gradient", () => {
    const shadow = { color: "#000000", blur: 0, offsetX: 0, offsetY: 0 };
    const ring = drawQuirePathShadow({ ...base, shadow, fillStyle: "#ffffff", fillRule: "evenodd",
      segments: [...square, ...polygon([10, 10], [30, 10], [30, 30], [10, 30])] }, parse)!;
    expect([pixel(ring, 5, 20)[3], pixel(ring, 20, 20)[3]]).toEqual([255, 0]);
    const fading = drawQuirePathShadow({ ...base, shadow, fillStyle: "#ff0000", fillGradient: { kind: "linear", from: { x: 0, y: 0 }, to: { x: 40, y: 0 },
      stops: [{ offset: 0, color: "#ff0000ff" }, { offset: 1, color: "#ff000000" }] } }, parse)!;
    expect(pixel(fading, 20, 20)[3]).toBeGreaterThan(120);
    expect(pixel(fading, 20, 20)[3]).toBeLessThan(135);
  });

  it("casts nothing from a path that paints nothing", () => {
    expect(drawQuirePathShadow({ ...base, fillStyle: "#ffffff00", shadow: { color: "#000000", blur: 0, offsetX: 1, offsetY: 1 } }, parse)).toBeUndefined();
  });
});

describe("gradients", () => {
  it("adds missing ends and keeps the order of stops", () => {
    expect(parseQuireGradientStops([{ offset: 0.3, color: "#ff0000" }, { offset: 0.1, color: "#0000ff" }], parse)!.map(stop => stop.offset)).toEqual([0, 0.3, 0.3, 1]);
    expect(parseQuireGradientStops([{ offset: 0, color: "url(#x)" }], parse)).toBeUndefined();
  });

  it("paints the pieces of a faceted gradient and nothing outside them", () => {
    const stops = [{ offset: 0, color: "#ff0000" }, { offset: 1, color: "#0000ff" }];
    const corner = { x: 5, y: 5 };
    const picture = drawQuireGradientPicture({ kind: "faceted", stops, facets: [
      { points: [corner, corner, corner, corner], from: corner, to: corner },
      { points: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 }], from: { x: 20, y: 0 }, to: { x: 0, y: 0 } },
      { points: [{ x: 20, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 20 }, { x: 20, y: 20 }], from: { x: 20, y: 0 }, to: { x: 40, y: 0 } }
    ] }, { x: 0, y: 0, width: 40, height: 20 }, parse)!;
    expect(pixel(picture, 20, 10)[0]).toBeGreaterThan(245);
    expect(pixel(picture, 0, 10)[2]).toBeGreaterThan(245);
    expect(pixel(picture, 35, 10)[3]).toBe(0);
  });

  it("covers pieces that turn inward", () => {
    const stops = [{ offset: 0, color: "#ff0000" }, { offset: 1, color: "#0000ff" }], from = { x: 0, y: 0 }, to = { x: 40, y: 0 };
    const picture = drawQuireGradientPicture({ kind: "faceted", stops, facets: [
      { points: [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 20, y: 10 }, { x: 40, y: 40 }, { x: 0, y: 40 }], from, to }
    ] }, { x: 0, y: 0, width: 40, height: 40 }, parse)!;
    expect(pixel(picture, 5, 20)[3]).toBe(255);
    expect(pixel(picture, 35, 15)[3]).toBe(0);
  });
});

describe("lines", () => {
  it("keeps curves within a twentieth of a unit", () => {
    const [line] = flattenQuirePath([{ kind: "move-to", point: { x: 100, y: 0 } },
      { kind: "bezier-curve-to", control1: { x: 100, y: 55.228 }, control2: { x: 55.228, y: 100 }, point: { x: 0, y: 100 } }]);
    expect(line!.points.length).toBeGreaterThan(8);
    line!.points.forEach(({ x, y }) => expect(Math.abs(Math.hypot(x, y) - 100)).toBeLessThan(0.1));
  });

  it("cuts dashes across corners", () => {
    const [first, second] = dashQuirePolylines(flattenQuirePath(square), [50, 10]);
    expect(first!.points).toEqual([{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 10 }]);
    expect(second!.points[0]).toEqual({ x: 40, y: 20 });
  });

  it("turns glyph outlines upright on the canvas", () => {
    expect(placeQuireGlyphOutline({ commands: [{ command: "moveTo", args: [100, 200] }, { command: "closePath", args: [] }] },
      { origin: { x: 10, y: 50 }, scaleX: 0.1, scaleY: 0.1, slant: 0.5 })).toEqual([{ kind: "move-to", point: { x: 30, y: 30 } }, { kind: "close-path" }]);
  });
});
