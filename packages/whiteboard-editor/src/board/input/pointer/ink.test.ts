import { expect, it, vi } from "vitest";
import type { Drag } from "../types";
import { applyBrush } from "../../model/brush";
import { createItem } from "../../model/objects";
import { loadSettings } from "../../model/pen";
import { appendInkPoint, beginInk, inkStroke, penPosition } from "./ink";
import { scenePoint } from "../../model/geometry";

it("preserves a rapid turn and its pressures in a single move under host and board zoom", () => {
  const canvas = {
    clientWidth: 800, clientHeight: 400,
    getBoundingClientRect: vi.fn(() => ({ left: 10, top: 20, width: 400, height: 200 }))
  } as unknown as HTMLCanvasElement;
  const event = {
    pointerId: 3, clientX: 58, clientY: 87, pressure: 0.35,
    getCoalescedEvents: () => [
      { pointerId: 3, clientX: 54, clientY: 80, pressure: 0.7 },
      { pointerId: 3, clientX: 54, clientY: 91, pressure: 0.5 },
      { pointerId: 3, clientX: 58, clientY: 87, pressure: 0.35 }
    ]
  } as unknown as PointerEvent;
  const start = { x: 30, y: 40 };
  const drag: Drag = { start, points: [start], mode: "draw", moved: false, removed: new Set(), pressures: [0.25] };
  const camera = { x: 20, y: 40, k: 2 };
  const end = penPosition(canvas, camera, drag, event);
  appendInkPoint(drag, scenePoint(camera, end), camera.k);
  expect(canvas.getBoundingClientRect).toHaveBeenCalledOnce();
  expect(drag.points).toEqual([start, { x: 34, y: 40 }, { x: 34, y: 51 }, { x: 38, y: 47 }]);
  expect(drag.pressures).toEqual([0.25, 0.7, 0.5, 0.35]);
});

it("keeps sampled bearing and speed aligned through a stationary press, coalescing and straightening", () => {
  const start = { x: 0, y: 0 };
  const canvas = {
    clientWidth: 800, clientHeight: 400,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 })
  } as unknown as HTMLCanvasElement;
  const camera = { x: 0, y: 0, k: 2 };
  const item = applyBrush(createItem("freedraw", start), "inkWash", { color: "#000", width: 12 });
  const drag: Drag = { start, item, points: [start], mode: "draw", moved: false, removed: new Set() };
  const down = {
    pointerId: 2, pointerType: "pen", clientX: 0, clientY: 0, pressure: 0.1, tiltX: 20, tiltY: 0, timeStamp: 5
  };
  beginInk(drag, down as PointerEvent, true);
  const event = {
    ...down, clientX: 32, pressure: 0.03, tiltX: -20, timeStamp: 29,
    getCoalescedEvents: () => [
      { ...down, pressure: 0.75, timeStamp: 6 },
      { ...down, pointerId: 1, clientX: 40, timeStamp: 8 },
      { ...down, clientX: 8, tiltX: 0, tiltY: -20, pressure: 0.6, timeStamp: 21 }
    ]
  } as unknown as PointerEvent;
  const end = penPosition(canvas, camera, drag, event);
  appendInkPoint(drag, scenePoint(camera, end), camera.k);
  const settings = loadSettings({ localStorage: { getItem: () => null } } as unknown as Window);
  expect(inkStroke(drag, settings)).toMatchObject({
    points: [[0, 0], [4, 0], [16, 0]], pressures: [0.75, 0.6, 0.03],
    customData: { quirekitNib: 1, quirekitSpeed: [50, 50, 255], quirekitAzimuth: [0, -90, 180] }
  });
  drag.straight = true;
  expect(inkStroke(drag, settings)).toMatchObject({
    points: [[0, 0], [16, 0]], pressures: [0.75, 0.03],
    customData: { quirekitSpeed: [50, 255], quirekitAzimuth: [0, 180] }
  });
});
