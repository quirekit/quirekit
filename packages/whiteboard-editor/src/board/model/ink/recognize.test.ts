import type { Item } from "../types";
import { expect, test } from "vitest";
import { createItem, stroke } from "../objects";
import { recognizeInk } from "./recognize";

/**
 * @param points - 在画布上采到的单笔路径。
 * @returns 带有时间、画笔与宿主扩展数据的原稿。
 */
function ink(points: number[][]): Item {
  const path = points.map(([x, y]) => ({ x: x!, y: y! }));
  const item = stroke(createItem("freedraw", path[0]!), path);
  return {
    ...item,
    customData: { quirekitBrush: "pen", quirekitTiming: { version: 1, startMs: 1, offsetsMs: points.map((_, i) => 5 * i) }, hostKey: 42 }
  };
}

const oval = Array.from({ length: 65 }, (_, i) => [
  301 + Math.cos(i * Math.PI / 32) * 96 + Math.sin(i * 4),
  120 + Math.sin(i * Math.PI / 32) * 32
]);
const rectangle = [[12, 9], [135, 11], [136, 76], [11, 74], [10, 11]];

test("single strokes keep their identity and ordinary shape editing properties", () => {
  const paths = {
    rectangle, ellipse: oval, diamond: [[115, 10], [230, 35], [115, 60], [0, 35], [115, 10]],
    line: [[90, 70], [70, 60], [61, 56], [10, 30]]
  };
  for (const [type, coordinates] of Object.entries(paths)) {
    const original = ink(coordinates);
    const input = structuredClone(original);
    const result = recognizeInk(original)!;
    expect(result).toMatchObject({ type, id: original.id, strokeColor: original.strokeColor, strokeWidth: 3 });
    expect(result.customData).toEqual({ hostKey: 42 });
    expect(result.points).toEqual(type === "line" ? [[0, 0], [-80, -40]] : undefined);
    expect(recognizeInk(ink(coordinates.slice().reverse()))?.type).toBe(type);
    expect(input).toEqual(original);
  }
});

test("do not straighten letters, open loops, repeated passes, erased or clipped ink", () => {
  for (const points of [
    [[0, 0]], [[10, 5], [11, 5]], [[0, 0], [90, 2], [10, 1], [100, 0]],
    [[0, 0], [60, 0], [60, 100], [0, 100]], [[0, 0], [70, 90], [0, 90], [70, 0], [0, 0]],
    [...oval, ...oval], [[0, 0], [100, 0], [50, 60], [0, 0]]
  ]) expect(recognizeInk(ink(points))).toBeUndefined();
  const good = ink(rectangle);
  for (const change of [
    { angle: 0.1 }, { locked: true }, { customData: { quirekitInkMask: {} } },
    { customData: { quirekitExtensionBrush: {} } }, { isDeleted: true }, { points: [[1, 0], [], [60, 0]] }
  ]) expect(recognizeInk({ ...good, ...change })).toBeUndefined();
});
