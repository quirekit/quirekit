import { expect, it, vi } from "vitest";
import type { Board } from "../session";
import { schedulePresentation } from "./schedule";

it("publishes only the last visible scale of a frame and never refreshes the tool strip for a pinch", () => {
  const requestAnimationFrame = vi.fn((_callback: FrameRequestCallback) => 12);
  const host = {
    win: { requestAnimationFrame, cancelAnimationFrame: vi.fn() },
    lifetime: new AbortController(),
    options: { onStateChange: vi.fn() },
    camera: { k: 1 },
    viewListeners: new Set<(view: unknown) => void>(),
    sources: { views: { settle: vi.fn() } },
    refreshZoom: vi.fn(),
    refresh: vi.fn(),
    render: vi.fn()
  };
  const { draw, state } = schedulePresentation(host as unknown as Board);
  // A parallel pan may briefly look like a zoom between the two pointer events.
  for (const k of [1.12, 1]) {
    host.camera.k = k;
    draw();
  }
  expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
  requestAnimationFrame.mock.calls[0]![0](0);
  expect(host.render).toHaveBeenCalledOnce();
  expect(host.options.onStateChange).not.toHaveBeenCalled();
  for (const k of [1.1, 1.2, 1.5]) {
    host.camera.k = k;
    draw();
  }
  expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
  requestAnimationFrame.mock.calls[1]![0](16);
  expect(host.refresh).not.toHaveBeenCalled();
  expect(host.refreshZoom).toHaveBeenCalledOnce();
  expect(host.options.onStateChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ zoom: 1.5 }));
  state();
  expect(host.refresh).toHaveBeenCalledOnce();
  host.lifetime.abort();
  expect(host.win.cancelAnimationFrame).toHaveBeenCalledWith(12);
  draw();
  expect(requestAnimationFrame).toHaveBeenCalledTimes(3);
});

it("reports a moved view once per painted frame, survives a failing listener and stays quiet at rest", () => {
  const frames: FrameRequestCallback[] = [];
  const seen: unknown[] = [];
  let reads = 0;
  const host = {
    win: { requestAnimationFrame: (run: FrameRequestCallback) => frames.push(run), cancelAnimationFrame: vi.fn() },
    lifetime: new AbortController(),
    options: {},
    camera: { x: 0, y: 0, k: 1 },
    /** @returns The projected center, counted to prove idle boards do no work. */
    get view() {
      reads++;
      return { pageId: "p", point: { x: 400 - host.camera.x, y: 300 - host.camera.y }, k: host.camera.k, fitted: false };
    },
    viewListeners: new Set<(view: unknown) => void>(),
    sources: { views: { settle: vi.fn() } },
    refreshZoom: vi.fn(),
    refresh: vi.fn(),
    render: vi.fn()
  };
  const { draw } = schedulePresentation(host as unknown as Board);
  draw();
  frames.shift()!(0);
  expect(reads).toBe(0);
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  host.viewListeners.add(() => { throw new Error("host"); });
  host.viewListeners.add(view => seen.push(view));
  draw();
  frames.shift()!(16);
  for (const x of [10, 20, 30]) {
    host.camera.x = x;
    draw();
  }
  expect(frames).toHaveLength(1);
  frames.shift()!(32);
  draw();
  frames.shift()!(48);
  expect(seen).toEqual([
    { pageId: "p", point: { x: 400, y: 300 }, k: 1, fitted: false },
    { pageId: "p", point: { x: 370, y: 300 }, k: 1, fitted: false }
  ]);
  expect(error).toHaveBeenCalledTimes(2);
  error.mockRestore();
});
