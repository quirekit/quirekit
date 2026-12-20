// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { cancellableSplitterRegistry } from "./cancel";
import type { SplitterDragHandle } from "./types";

it("releases one drag once, ignores composition and detaches the shortcut on unmount", () => {
  const sizes = [35, 65];
  const finish = vi.fn();
  let drag!: SplitterDragHandle;
  const unregister = vi.fn();
  const registry = cancellableSplitterRegistry({
    register: handle => { drag = handle; return unregister; }
  }, () => ({ getSizes: () => sizes, setSizes: next => { sizes.splice(0, 2, ...next); } }));
  const remove = registry.register({
    id: "navigation", orientation: "horizontal", element: document.createElement("div"),
    onActivate: vi.fn(), onDeactivate: () => finish(sizes.slice())
  });
  /** @param isComposing - Whether the IME owns this key. @returns Whether Escape was consumed. */
  function escape(isComposing = false): boolean {
    const event = new KeyboardEvent("keydown", { key: "Escape", cancelable: true, isComposing });
    document.dispatchEvent(event);
    return event.defaultPrevented;
  }

  expect(escape()).toBe(false);
  drag.onActivate({ x: 35, y: 10 });
  sizes.splice(0, 2, 42, 58);
  expect(escape(true)).toBe(false);
  expect(sizes).toEqual([42, 58]);
  expect(escape()).toBe(true);
  drag.onDeactivate();
  expect(finish.mock.calls).toEqual([[[35, 65]]]);
  expect(escape()).toBe(false);

  drag.onActivate({ x: 35, y: 10 });
  sizes.splice(0, 2, 40, 60);
  drag.onDeactivate();
  expect(escape()).toBe(false);
  expect(finish).toHaveBeenLastCalledWith([40, 60]);
  drag.onActivate({ x: 40, y: 10 });
  remove();
  expect(escape()).toBe(false);
  expect(unregister).toHaveBeenCalledOnce();
});
