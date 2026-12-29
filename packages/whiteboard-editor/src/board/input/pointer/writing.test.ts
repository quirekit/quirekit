import { expect, it } from "vitest";
import { applyBrush, brushes } from "../../model/brush";
import { hit } from "../../model/geometry";
import { inkMask } from "../../model/mask";
import { createItem, stroke } from "../../model/objects";
import type { Drag } from "../types";
import { appendInkPoint, penPosition } from "./ink";
import { cellAt, clipStroke, exitPoint } from "./writing";

const cell = { x: 0, y: 0, width: 120, height: 120 };

it("assigns shared edges once and stops diagonals at the segment intersection", () => {
  const right = { ...cell, x: 120 };
  expect(cellAt([cell, right], { x: 120, y: 15 })).toBe(right);
  expect(cellAt([cell, right], { x: 239, y: 120 })).toBeUndefined();
  expect(cellAt([cell, right], { x: 0, y: 0 })).toBe(cell);
  const center = { x: 60, y: 60 };
  expect(exitPoint(cell, center, { x: 180, y: 150 })).toEqual({ x: 120, y: 105 });
  expect(exitPoint(cell, center, { x: 0, y: -60 })).toEqual({ x: 30, y: 0 });
  expect(exitPoint(cell, center, { x: -60, y: 60 })).toEqual({ x: 0, y: 60 });
  expect(exitPoint(cell, center, { x: 60, y: 160 })).toEqual({ x: 60, y: 120 });
});

it("does not bridge a pen excursion hidden inside a coalesced event", () => {
  const canvas = {
    clientWidth: 300, clientHeight: 300,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 300 })
  } as unknown as HTMLCanvasElement;
  const start = { x: 60, y: 60 };
  const drag: Drag = {
    start, mode: "draw", points: [start], pressures: [0.3], tilts: [0],
    moved: true, removed: new Set(), writingArea: cell
  };
  const event = {
    pointerId: 1, clientX: 50, clientY: 50, pressure: 0.1,
    getCoalescedEvents: () => [
      { pointerId: 1, clientX: 80, clientY: 60, pressure: 0.5, tiltX: 45 },
      { pointerId: 1, clientX: 160, clientY: 20, pressure: 0.8, tiltX: 90 },
      { pointerId: 1, clientX: 50, clientY: 50, pressure: 0.1 }
    ]
  } as unknown as PointerEvent;
  const end = penPosition(canvas, { x: 0, y: 0, k: 1 }, drag, event);
  appendInkPoint(drag, end, 1);
  expect(drag.points).toEqual([start, { x: 80, y: 60 }, { x: 120, y: 40 }]);
  expect(drag.pressures).toEqual([0.3, 0.5, 0.8]);
  expect(drag.tilts).toEqual([0, 0.5, 1]);
});

it("keeps interior strokes native and clips the full nib for edge taps", () => {
  const center = { x: 60, y: 60 }, edge = { x: 119, y: 60 };
  for (const brush of brushes) {
    const item = applyBrush(createItem("freedraw", center), brush, { width: 16, color: "#263750" });
    const interior = stroke(item, [center]);
    expect(clipStroke(interior, cell)).toBe(interior);
    const dot = clipStroke(stroke(item, [edge]), cell)!;
    expect(inkMask(dot), brush).toBeDefined();
    expect(dot.x + dot.width, brush).toBeCloseTo(120);
    expect(hit(dot, { x: 122, y: 60 }, 0), brush).toBe(false);
  }
});
