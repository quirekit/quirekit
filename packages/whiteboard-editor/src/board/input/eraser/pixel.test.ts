import { expect, it } from "vitest";
import { boxOf, hit } from "../../model/geometry";
import { createItem, duplicate, stroke, transform } from "../../model/objects";
import { validated } from "../../model/scene";
import { lassoHit } from "../pointer/lasso";
import { marqueeHit } from "../marquee";
import { cutStroke as cut } from "./cut";
import type { Item, Point } from "../../model/types";
import { sweep } from "./shape";

/** @param item - Target. @param a - Start. @param b - Release. @param r - Nib radius. @returns Visible pieces. */
function cutStroke(item: Item, a: Point, b: Point, r: number) {
  return cut(item, sweep(a === b ? [a] : [a, b], r));
}

const start = { x: 0, y: 0 };
const line = {
  ...stroke(createItem("freedraw", start), [start, { x: 100, y: 0 }]),
  strokeWidth: 20,
  customData: { quirekitBrush: "pen" }
};
const middle = { x: 50, y: 0 };

it("keeps one continuous stroke after a one-pixel graze or an interior pinhole", () => {
  const edge = cutStroke(line, { x: 40, y: 16 }, { x: 60, y: 16 }, 7)!;
  expect(edge).toHaveLength(1);
  expect(hit(edge[0]!, middle, 0)).toBe(true);
  expect(hit(edge[0]!, { x: 50, y: 9.5 }, 0)).toBe(false);
  const dot = cutStroke(line, middle, middle, 7)!;
  expect(dot).toHaveLength(1);
  expect(hit(dot[0]!, middle, 4)).toBe(false);
  expect(hit(dot[0]!, { x: 50, y: -8 }, 0)).toBe(true);
  expect(marqueeHit(dot[0]!, { x: 49, y: -1, width: 2, height: 2 })).toBe(false);
  expect(
    lassoHit(dot[0]!, [
      { x: 48, y: -1 },
      { x: 50, y: 1 },
      { x: 52, y: -1 }
    ])
  ).toBe(false);
  expect(
    lassoHit(dot[0]!, [
      { x: 18, y: -20 },
      { x: 20, y: 20 },
      { x: 22, y: -20 }
    ])
  ).toBe(true);
  expect(cutStroke(dot[0]!, middle, middle, 7)).toBeUndefined();
});

it("separates only disconnected ink and keeps both pieces editable after a round trip", () => {
  const fragments = cutStroke(line, { x: 50, y: -25 }, { x: 50, y: 25 }, 7)!;
  expect(fragments).toHaveLength(2);
  const [left, right] = JSON.parse(JSON.stringify(fragments));
  expect(left.id).toBe(line.id);
  expect(right.id).not.toBe(left.id);
  expect(boxOf(left).x + boxOf(left).width).toBeCloseTo(43, 1);
  expect(boxOf(right).x).toBeCloseTo(57, 1);
  expect(hit(right, { x: 10, y: 0 }, 0)).toBe(false);
  expect(hit(duplicate([right], { x: 0, y: 50 })[0]!, { x: 70, y: 50 }, 0)).toBe(true);
  expect(hit(transform(left, start, 2), { x: 82, y: 0 }, 0)).toBe(true);
  expect(cutStroke(right, middle, { x: 120, y: 0 }, 15)).toEqual([]);
});

it("keeps locked ink and non-ink layers intact, including under a full sweep", () => {
  const eraser = sweep([start, { x: 100, y: 0 }], 20);
  for (const item of [
    { ...line, locked: true },
    { ...line, isDeleted: true },
    { ...line, opacity: 0 },
    ...(["text", "ellipse", "image", "rectangle", "line", "arrow"] as const).map(type => createItem(type, middle))
  ])
    expect(cut(item, eraser)).toBeUndefined();
  expect(cut(line, eraser)).toEqual([]);
});

it("validates hole geometry on reimport instead of revealing hidden ink when metadata is damaged", () => {
  const elements = cutStroke(line, middle, middle, 7)!;
  const scene = { type: "excalidraw", version: 2, elements, appState: {}, files: {}, source: "test" };
  expect(validated(JSON.parse(JSON.stringify(scene))).elements).toMatchObject(elements);
  const broken = {
    ...elements[0]!,
    customData: { quirekitInkMask: { w: 100, h: 20, brush: "pen", width: 20, rings: [[0, 0, 1, 2]] } }
  };
  expect(() => validated({ ...scene, elements: [broken] })).toThrow(/笔迹擦除/);
});

it("retains the inner island when a closed eraser loop is traced twice", () => {
  const square = [
    { x: 45, y: -5 },
    { x: 55, y: -5 },
    { x: 55, y: 5 },
    { x: 45, y: 5 }
  ];
  const result = cut(line, sweep([...square, ...square, square[0]!], 1))!;
  expect(result).toHaveLength(2);
  expect(hit(result[0]!, middle, 0)).toBe(false);
  expect(hit(result[1]!, middle, 0)).toBe(true);
  expect(hit(result[1]!, square[0]!, 0)).toBe(false);
});
