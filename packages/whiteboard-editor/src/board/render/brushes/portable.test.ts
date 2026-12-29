import { expect, it } from "vitest";
import { applyBrush } from "../../model/brush";
import { createItem } from "../../model/objects";
import { path } from "../../model/geometry";
import { nibPolygon } from "../ink";
import { recordContour } from "./portable";
import { readContour } from "../../model/ink/contour";

const item = applyBrush({
  ...createItem("freedraw", { x: 10, y: 20 }),
  points: [[0, 0], [20, 0]], pressures: [0.2, 0.7], width: 20, height: 1
}, "inkWash", { width: 9, color: "#000" });
const controls = [[10, 19], [30, 20], [10, 21]];
const inks = new Map([["inkWash", { outline: () => controls }]]);

it("replays local controls without the brush and never overrides a hard clip", () => {
  const saved = JSON.parse(JSON.stringify(recordContour(item, inks)));
  expect(nibPolygon(saved, path(saved), 9)).toEqual(controls);
  expect(readContour({ ...saved, x: 35 }, 9)?.[1]).toEqual([55, 20]);
  expect(readContour(saved, 10)).toBeUndefined();
  expect(saved.pressures).toEqual(item.pressures);
  saved.customData.quirekitInkMask = {};
  expect(readContour(saved, 9)).toBeUndefined();
});

it("rejects malformed projections and preserves legacy source samples", () => {
  expect(recordContour(item, new Map())).toBe(item);
  expect(nibPolygon(item, path(item), 9, inks)).toEqual(controls);
  const saved = JSON.parse(JSON.stringify(recordContour(item, inks)));
  for (const value of ["0", NaN, Infinity, 1e20, {}, []]) {
    saved.customData.quirekitContour.xy[0] = value;
    expect(readContour(saved, 9)).toBeUndefined();
  }
});
