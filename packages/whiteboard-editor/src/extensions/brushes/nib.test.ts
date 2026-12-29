import { afterAll, expect, it } from "vitest";
import { installExtensions } from "@quirekit/whiteboard-core";
import { Freehand } from "../../board/extensions/preset";
import { applyBrush, createItem, nibPolygon as project } from "../../plugin";
import { ArtisticBrushes } from "./preset";

const registry = installExtensions([Freehand, ArtisticBrushes]);
afterAll(() => registry.destroy());

/** @param args - Original item, path and width. @returns Controls with the installed brush set. */
function nibPolygon(...args: Parameters<typeof project>) {
  return project(args[0], args[1], args[2], registry.addInkRenderers);
}

const line = Array.from({ length: 21 }, (_, i) => ({ x: i * 5, y: 0 }));
const origin = line[0]!;
const held = line.map(() => 0.85);
const style = { width: 16, color: "#111" };
const fresh = createItem("freedraw", origin);

/** @param values - Coordinates in the direction perpendicular to travel. @returns Full nib spread. */
function span(values: number[]): number {
  return Math.max(...values) - Math.min(...values);
}

it("keeps a planted finish, narrows a lifted brush even when tilted, and preserves old strokes", () => {
  const base = { ...fresh, pressures: held, simulatePressure: false, customData: {
    quirekitBrush: "inkWash", quirekitTilt: line.map(() => 0.7), quirekitAzimuth: line.map(() => 70)
  } };
  const item = applyBrush(base, "inkWash", style);
  const stop = nibPolygon(item, line, style.width);
  const lift = nibPolygon({ ...item, pressures: held.map((p, i) => Math.min(p, (20 - i) / 10)) }, line, style.width);
  expect(span(stop.filter(([x]) => x! >= 100).map(p => p[1]!))).toBeGreaterThan(12);
  expect(span(lift.filter(([x]) => x! >= 99).map(p => p[1]!))).toBeLessThan(2);
  const legacy = nibPolygon(base, line, style.width);
  expect(stop).not.toEqual(legacy);
  expect(nibPolygon({ ...base, customData: { ...base.customData, quirekitNib: 0 } }, line, style.width)).toEqual(legacy);
});

it("uses an oriented fountain nib, keeps hairlines readable and honours zero pressure response", () => {
  const item = applyBrush({ ...fresh, pressures: held, simulatePressure: false }, "fountain", style);
  const across = span(nibPolygon(item, line, 4).map(p => p[1]!));
  const down = span(nibPolygon(item, line.map(({ x }) => ({ x: 0, y: x })), 4).map(p => p[0]!));
  expect(down).toBeGreaterThan(across * 1.45);
  const light = span(nibPolygon({ ...item, pressures: held.map(() => 0.02) }, line, 4).map(p => p[1]!));
  expect(light).toBeGreaterThan(0.4);
  expect(light).toBeLessThan(across / 2);
  const fixed = { ...item, customData: { ...item.customData as object, quirekitPressure: 0 } };
  expect(nibPolygon(fixed, line, 4)).toEqual(nibPolygon({ ...fixed, pressures: held.map(() => 0) }, line, 4));
});

it("uses speed for unmeasured ink and handles dots, reversals and missing sensor values", () => {
  for (const brush of ["inkWash", "fountain"] as const) {
    const item = applyBrush(fresh, brush, style);
    /** @param speed - CSS pixels per 10 milliseconds, in tenths. @returns Width across the middle. */
    const width = (speed: number) => span(nibPolygon({
      ...item, customData: { ...item.customData as object, quirekitSpeed: line.map(() => speed) }
    }, line, 16).filter(([x]) => x! > 30 && x! < 70).map(p => p[1]!));
    expect(width(10)).toBeGreaterThan(width(180) * 1.35);
    const sparse = nibPolygon(item, [origin, line.at(-1)!], 16);
    expect(span(sparse.filter(([x]) => x! > 10 && x! < 90).map(p => p[1]!))).toBeGreaterThan(3);
    for (const points of [[origin], [origin, origin], [origin, line[3]!, origin, origin]]) {
      const outline = nibPolygon(item, points, 16);
      expect(outline.flat().every(Number.isFinite)).toBe(true);
      expect(span(outline.map(p => p[1]!))).toBeGreaterThan(1);
    }
  }
});

it("rotates the contact with the barrel and ignores malformed or unaligned sensor data", () => {
  const item = applyBrush({ ...fresh, simulatePressure: false, pressures: held }, "inkWash", style);
  const base = { ...item.customData as object, quirekitTilt: held };
  /** @param axis - Projected bearing samples. @returns Contact spread perpendicular to travel. */
  const spread = (axis: number[]) => span(nibPolygon({
    ...item, customData: { ...base, quirekitAzimuth: axis }
  }, line, 16).map(p => p[1]!));
  expect(spread(line.map(() => 90))).toBeGreaterThan(spread(line.map(() => 0)) * 1.6);
  expect(spread([90])).toBe(spread([]));
  expect(spread(line.map(() => NaN))).toBe(spread([]));
  expect(nibPolygon({ ...item, customData: { ...base, quirekitSpeed: [250] } }, line, 16))
    .toEqual(nibPolygon({ ...item, customData: base }, line, 16));
});

it("treats a stylus reporting constant half pressure like touch input, without changing a real press", () => {
  const item = applyBrush(fresh, "inkWash", style);
  const customData = { ...item.customData as object, quirekitSpeed: line.map(() => 110) };
  const stylus = { ...item, simulatePressure: false, pressures: line.map(() => 0.5), customData };
  const touch = { ...item, simulatePressure: true, customData };
  expect(nibPolygon(stylus, line, 16)).toEqual(nibPolygon(touch, line, 16));
  expect(nibPolygon({ ...stylus, pressures: held }, line, 16)).not.toEqual(nibPolygon(touch, line, 16));
});
