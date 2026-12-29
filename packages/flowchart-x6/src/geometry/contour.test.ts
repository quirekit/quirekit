import { flowchartShapes } from "@quirekit/flowchart";
import { expect, it } from "vitest";
import { shapeGeometry } from "./shapes";

/** @param path - Absolute path data. @returns Angle in degrees each elliptical arc turns through. */
function arcAngles(path: string): number[] {
  const angles: number[] = [];
  let x = 0, y = 0;
  for (const [, command, body] of path.matchAll(/([MLHVQCAZ])([^MLHVQCAZ]*)/gu)) {
    const values = body!.trim().split(/[\s,]+/u).filter(Boolean).map(Number), next = [...values];
    if (command === "A") {
      const [rx, ry, , large] = values as [number, number, number, number];
      const half = Math.asin(Math.min(1, Math.hypot((values[5]! - x) / rx, (values[6]! - y) / ry) / 2)) * 2 * 180 / Math.PI;
      angles.push(large ? 360 - half : half);
    }
    if (command === "H") x = next[0]!; else if (command === "V") y = next[0]!; else if (command !== "Z") [x, y] = next.slice(-2) as [number, number];
  }
  return angles;
}

it("draws no contour arc wider than X6 reads whole, so connectors end on the contour", () => {
  let arcs = 0;
  for (const shape of flowchartShapes) for (const [width, height] of [[160, 100], [80, 180]]) {
    for (const angle of arcAngles(shapeGeometry({ shape, width: width!, height: height! }).outline)) {
      arcs++;
      expect(angle, shape).toBeLessThan(120);
    }
  }
  expect(arcs).toBeGreaterThan(0);
});
