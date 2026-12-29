// @vitest-environment happy-dom
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useMenuTaskReady } from "./menu-task";

it("waits for the outgoing sheet to return focus and leaves any later focus change to its owner", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { frames.set(++id, cb); return id; });
  vi.stubGlobal("cancelAnimationFrame", (key: number) => frames.delete(key));
  const root = createRoot(document.createElement("div"));
  const trigger = document.createElement("button"), sheet = document.createElement("section"), field = document.createElement("input");
  sheet.setAttribute("role", "dialog");
  const action = document.createElement("button");
  sheet.append(action);
  document.body.append(trigger, sheet, field);
  let ready = false;
  /** @param props - Owner-controlled task visibility. @returns No UI. */
  function Task({ active }: { active: boolean }) {
    ready = useMenuTaskReady(active);
    return null;
  }
  /** @param active - Task requested by the current host. */
  async function display(active: boolean) {
    await act(() => root.render(createElement(StrictMode, null, createElement(Task, { active }))));
  }
  /** Run only the animation callbacks already queued for this frame. */
  async function advance() {
    const callbacks = [...frames.values()];
    frames.clear();
    await act(() => { callbacks.forEach(cb => cb(0)); });
  }
  try {
    action.focus();
    await display(true);
    sheet.dataset.state = "closed";
    await advance();
    expect(ready).toBe(false);
    trigger.focus();
    await advance();
    expect(ready).toBe(true);
    expect(document.activeElement).toBe(trigger);

    // Pointer selection often leaves focus on the body for a frame between two
    // overlays. A second dialog must capture the restored trigger, not the body.
    await display(false);
    action.focus();
    await display(true);
    await advance();
    action.blur();
    await advance();
    expect(ready).toBe(false);
    trigger.focus();
    await advance();
    expect(ready).toBe(true);

    field.focus();
    await display(false);
    expect(document.activeElement).toBe(field);
    await display(true);
    await advance();
    expect(ready).toBe(true);

    await display(false);
    action.focus();
    await display(true);
    await advance();
    field.focus();
    await advance();
    expect(ready).toBe(true);
    expect(document.activeElement).toBe(field);

    await display(false);
    action.focus();
    await display(true);
    await advance();
    await display(false);
    expect(frames.size).toBe(0);
    expect(ready).toBe(false);

    // React can remove the whole dialog before the next task's effect runs.
    action.blur();
    sheet.remove();
    await display(true);
    await advance();
    expect(ready).toBe(false);
    trigger.focus();
    await advance();
    expect(ready).toBe(true);
  } finally {
    await act(() => root.unmount());
    trigger.remove();
    sheet.remove();
    field.remove();
    vi.unstubAllGlobals();
  }
});
