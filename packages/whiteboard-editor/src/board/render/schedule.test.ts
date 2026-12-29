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
