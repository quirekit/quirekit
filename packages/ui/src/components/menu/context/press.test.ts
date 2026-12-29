// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { bindContextMenuPress } from "./press";

afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); });

/** @returns A real region with one child row, press and cleanup. */
function fixture() {
  vi.useFakeTimers();
  const target = document.createElement("div");
  const item = document.createElement("span");
  target.append(item);
  document.body.append(target);
  const stop = bindContextMenuPress(target);
  const seen = vi.fn();
  target.addEventListener("contextmenu", seen);
  /** @param type - Pointer phase. @param props - Changed pointer coordinates and identity. */
  function send(type: string, props: PointerEventInit = {}): void {
    item.dispatchEvent(new PointerEvent(type, { pointerId: 3, clientX: 20, clientY: 35, button: 0,
      isPrimary: true, pointerType: "touch", bubbles: true, ...props }));
  }
  return { target, item, seen, send, stop };
}

it.each(["tap","scroll","move","cancel","second","escape","removed","dispose","mouse"])("ignores a %s before the menu hold", cause => {
  const { target, item, seen, send, stop } = fixture();
  send("pointerdown", cause === "mouse" ? { pointerType: "mouse" } : {});
  if (cause === "tap") send("pointerup");
  if (cause === "scroll") target.dispatchEvent(new Event("scroll"));
  if (cause === "move") send("pointermove", { clientY: 50 });
  if (cause === "cancel") send("pointercancel");
  if (cause === "second") send("pointerdown", { pointerId: 4, isPrimary: false });
  if (cause === "escape") target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  if (cause === "removed") item.remove();
  if (cause === "dispose") stop();
  vi.advanceTimersByTime(750);
  expect(seen).not.toHaveBeenCalled();
  stop();
});

it("dispatches once to the original child and consumes only the compatibility click", () => {
  const { item, seen, send, stop } = fixture();
  send("pointerdown", { pointerType: "pen" });
  vi.advanceTimersByTime(700);
  expect(seen).toHaveBeenCalledOnce();
  const menu = seen.mock.calls[0]![0] as MouseEvent;
  expect(menu.target).toBe(item);
  expect([menu.clientX, menu.clientY]).toEqual([20, 35]);
  const released = vi.fn();
  item.addEventListener("pointerup", released);
  send("pointerup", { pointerType: "pen" });
  expect(released).toHaveBeenCalledOnce();
  const click = vi.fn();
  item.addEventListener("click", click);
  item.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
  expect(click).not.toHaveBeenCalled();
  item.click();
  expect(click).toHaveBeenCalledOnce();
  stop();
});
