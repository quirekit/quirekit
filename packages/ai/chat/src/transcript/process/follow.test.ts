// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { followChatText } from "./follow";

afterEach(() => vi.unstubAllGlobals());

it("keeps following when newer text lands before the scroll event, and stops only when the reader moves up", () => {
  let resize = () => {}, height = 300;
  vi.stubGlobal("ResizeObserver", class {
    /** @param callback - Layout callback. */
    constructor(callback: () => void) { resize = callback; }
    /** Layout is driven by the test. */
    observe(): void {}
    /** Nothing to release. */
    disconnect(): void {}
  });
  const area = document.createElement("div"), content = document.createElement("div");
  let top = 0;
  Object.defineProperties(area, {
    clientHeight: { value: 100 },
    scrollHeight: { get: () => height },
    scrollTop: { get: () => top, set: (value: number) => { top = Math.max(0, Math.min(value, height - 100)); } }
  });
  const stop = followChatText(area, content, () => {});
  resize();
  expect(top).toBe(200);
  // More text arrived between the programmatic scroll and its event.
  height = 500;
  area.dispatchEvent(new Event("scroll"));
  resize();
  expect(top).toBe(400);
  // The reader scrolls up to read, then returns to the latest line.
  top = 150;
  area.dispatchEvent(new Event("scroll"));
  height = 700;
  resize();
  expect(top).toBe(150);
  top = 600;
  area.dispatchEvent(new Event("scroll"));
  height = 900;
  resize();
  expect(top).toBe(800);
  stop();
});
