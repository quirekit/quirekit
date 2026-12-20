// @vitest-environment happy-dom
import { effectScope, nextTick, shallowRef } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import { useQuireNarrowLayout } from "./narrow";

afterEach(() => { vi.unstubAllGlobals(); });

it("measures the host, preserves hidden layouts and disconnects replaced targets", async () => {
  let measure!: (width: number) => void;
  const disconnect = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    /** @param update - Receive element widths independently of the page width. */
    constructor(update: ResizeObserverCallback) {
      measure = width => update([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
    observe = vi.fn();
    disconnect = disconnect;
  });
  const scope = effectScope();
  const host = shallowRef<HTMLElement>();
  const narrow = scope.run(() => useQuireNarrowLayout(host, 560))!;
  host.value = document.createElement("div");
  await nextTick();
  measure(560);
  expect(narrow.value).toBe(true);
  measure(0);
  expect(narrow.value).toBe(true);
  host.value = document.createElement("section");
  await nextTick();
  expect(disconnect).toHaveBeenCalledOnce();
  measure(561);
  expect(narrow.value).toBe(false);
  scope.stop();
  expect(disconnect).toHaveBeenCalledTimes(2);
});
