import { expect, it } from "vitest";
import { createDrawingShapePreview as createShapePreview } from "./preview";
import { readDrawingPreviewBoundsPoints as readPreviewBoundsPoints } from "./bounds";

it("keeps brackets open and fits curves without shrinking to their control polygon", () => {
  expect(createShapePreview("leftBracket").paths.every(path => !path.d.endsWith("Z"))).toBe(true);
  expect(createShapePreview("arc").paths).toHaveLength(1);
  expect(Number(createShapePreview("heart").viewBox.split(" ")[2])).toBeLessThan(125);
  expect(Number(createShapePreview("borderCallout3").viewBox.split(" ")[0])).toBeLessThan(-8);
});

it("includes interior Bézier extrema as well as endpoints", () => {
  const points = readPreviewBoundsPoints([
    { kind: "move-to", point: { x: 0, y: 0 } },
    { kind: "bezier-curve-to", control1: { x: 0, y: 100 }, control2: { x: 100, y: 100 }, point: { x: 100, y: 0 } }
  ]);
  expect(Math.max(...points.map(point => point.y))).toBeCloseTo(75);
});
