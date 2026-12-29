import { expect, it } from "vitest";
import { boxOf, hit } from "../../model/geometry";
import { createItem, stroke } from "../../model/objects";
import { cutStroke } from "./cut";
import { sweep } from "./shape";

const a = { x: 0, y: 0 };
const line = {
  ...stroke(createItem("freedraw", a), [a, { x: 100, y: 0 }]),
  pressures: [0, 1],
  simulatePressure: false,
  groupIds: ["set"],
  customData: { quirekitTilt: [1, 0], quirekitBrush: "chalk" }
};

it("splits a two-point stroke at a fast perpendicular crossing without resampling pigment, pressure or tilt", () => {
  const result = cutStroke(
    line,
    sweep(
      [
        { x: 50, y: -100 },
        { x: 50, y: 100 }
      ],
      10
    )
  )!;
  expect(result).toHaveLength(2);
  expect(result[0]!.id).toBe(line.id);
  expect(result[1]!.id).not.toBe(line.id);
  expect(result[0]!.x + result[0]!.width).toBeCloseTo(40, 1);
  expect(result[1]!.x).toBeCloseTo(60, 1);
  for (const part of result)
    expect(part).toMatchObject({
      pressures: [0, 1],
      groupIds: ["set"],
      customData: { quirekitTilt: [1, 0], quirekitBrush: "chalk" }
    });
  expect(
    cutStroke(
      line,
      sweep(
        [
          { x: 50, y: 20 },
          { x: 100, y: 20 }
        ],
        10
      )
    )
  ).toBeUndefined();
});

it("respects rotation and removes dots and fully covered paths", () => {
  const parts = cutStroke({ ...line, angle: Math.PI / 2 }, sweep([{ x: 50, y: 0 }], 5))!;
  expect(parts).toHaveLength(2);
  expect(boxOf(parts[0]!).height).toBeGreaterThan(45);
  expect(hit(parts[0]!, { x: 50, y: -30 }, 0)).toBe(true);
  expect(hit(parts[1]!, { x: 50, y: 30 }, 0)).toBe(true);
  expect(cutStroke(createItem("freedraw", a), sweep([a], 5))).toEqual([]);
  expect(cutStroke(line, sweep([a, { x: 100, y: 0 }], 4))).toEqual([]);
});
