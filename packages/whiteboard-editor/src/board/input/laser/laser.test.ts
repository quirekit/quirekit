import { expect, it, vi } from "vitest";
import { laserCurve } from "./curve";
import { paintLaser } from "./paint";
import { addLaserSamples } from "./samples";
import type { TracePoint } from "../types";

it("projects coalesced samples through a scaled host, keeps the endpoint and bounds the input queue", () => {
  const canvas = {
    clientWidth: 800, clientHeight: 400,
    getBoundingClientRect: vi.fn(() => ({ width: 400, height: 200 }))
  };
  const event = {
    clientX: 210, clientY: 110, timeStamp: 100,
    getCoalescedEvents: () => [
      { clientX: 170, clientY: 70, timeStamp: 90 },
      { clientX: 210, clientY: 110, timeStamp: 100 }
    ]
  };
  const samples: TracePoint[] = [];
  addLaserSamples(samples, 1, { x: 400, y: 200 }, 150, canvas as unknown as HTMLCanvasElement, event as unknown as PointerEvent);
  expect(samples).toEqual([{ x: 320, y: 120, time: 140, stroke: 1 }, { x: 400, y: 200, time: 150, stroke: 1 }]);
  expect(canvas.getBoundingClientRect).toHaveBeenCalledOnce();
  for (let x = 0; x < 1000; x++) addLaserSamples(samples, 2, { x, y: 0 }, 151 + x, canvas as unknown as HTMLCanvasElement);
  expect(samples.length).toBeLessThan(400);
  expect(samples.at(-1)).toMatchObject({ x: 999, y: 0, stroke: 2 });
});

it("moves the tail continuously along a curved span without lagging the newest point", () => {
  const samples = [{ x: 0, y: 0, time: 0, stroke: 1 }, { x: 120, y: 120, time: 100, stroke: 1 }, { x: 240, y: 0, time: 200, stroke: 1 }];
  const path = laserCurve(samples, 50);
  expect(path[0]!.x).toBeCloseTo(60);
  expect(path[0]!.y).toBeGreaterThan(65);
  expect(path.at(-1)).toMatchObject(samples[2]!);
  expect(laserCurve(samples, 100)[0]).toMatchObject(samples[1]!);
  expect(laserCurve(samples, 101)[0]!.x).toBeGreaterThan(120);
  expect(laserCurve(samples, 101)[0]!.x).toBeLessThan(122);
  // Removing the incoming leg must not change the shape of the following leg.
  expect(laserCurve(samples, 100)[0]!.outgoing).toEqual(path[1]!.outgoing);
  expect(laserCurve(samples, 101)[0]!.outgoing.y).toBeLessThan(0);
  expect(laserCurve(samples, 101)[0]!.trimmedSpan).toBeCloseTo(0.99 * Math.hypot(120, 120));
});

it("fills once per stroke, including a tap and an abrupt reversal, with no connecting segment", () => {
  const ctx = { beginPath: vi.fn(), moveTo: vi.fn(), bezierCurveTo: vi.fn(), arc: vi.fn(), closePath: vi.fn(), fill: vi.fn() };
  const samples = [0, 220, 0, 330].map((x, i) => ({ x, y: 0, stroke: i === 3 ? 2 : 1, time: i * 10 }));
  paintLaser(ctx as unknown as CanvasRenderingContext2D, samples, 60);
  expect(ctx.fill).toHaveBeenCalledTimes(2);
  expect(ctx.moveTo).toHaveBeenCalledTimes(2);
  expect(ctx.bezierCurveTo).toHaveBeenCalledTimes(4);
  for (const controls of ctx.bezierCurveTo.mock.calls) {
    for (let i = 0; i < controls.length; i += 2) {
      expect(controls[i]).toBeGreaterThanOrEqual(0);
      expect(controls[i]).toBeLessThanOrEqual(220);
      expect(Math.abs(controls[i + 1])).toBeLessThan(3);
    }
  }
});

it("retains the first and last points of a noisy gesture and does not repaint old ink on release", () => {
  const samples: TracePoint[] = [];
  const canvas = {} as HTMLCanvasElement;
  for (let i = 0; i < 40; i++) {
    addLaserSamples(samples, 1, { x: i * 8, y: 30 + (i % 2 ? 4 : -4) }, 10 * i, canvas);
  }
  const curve = laserCurve(samples, 0);
  expect(curve[0]).toMatchObject(samples[0]!);
  expect(curve.at(-1)).toMatchObject(samples.at(-1)!);
  const interior = curve.filter(p => p.x >= 48 && p.x <= 264);
  expect(interior.length).toBeGreaterThan(10);
  expect(Math.max(...interior.map(p => Math.abs(p.y - 30)))).toBeLessThan(1);
  addLaserSamples(samples, 1, { x: 312, y: 34 }, 700, canvas);
  expect(samples.at(-1)!.time).toBe(390);
});

it("keeps a sweeping turn across sparse samples and preserves the final tangent during fade", () => {
  const samples = [[0, 0], [59, 17], [114, 8], [172, -36], [202, -82], [208, -98]]
    .map(([x, y], i) => ({ x: x!, y: y!, time: i * 30, stroke: 1 }));
  const knots = laserCurve(samples, 0);
  expect(knots[1]!.y).toBeGreaterThan(knots[2]!.y);
  expect(knots[0]!.outgoing.y).toBeGreaterThan(knots[1]!.outgoing.y);
  expect(knots[1]!.outgoing.y).toBeGreaterThan(knots[2]!.outgoing.y);
  expect(laserCurve(samples, 124).at(-1)!.incoming).toEqual(knots.at(-1)!.incoming);
});
