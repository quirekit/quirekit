// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { createQuireSelectionGesture } from "./mount";

it("keeps the canvas hold during a sibling scroll but yields to its own scrolling region", async () => {
  const host = document.createElement("div");
  const target = document.createElement("div");
  const content = document.createElement("span");
  const toolbar = document.createElement("div");
  target.append(content);
  host.append(target, toolbar);
  document.body.append(host);
  const held = vi.fn();
  const gesture = createQuireSelectionGesture({ target, longPressDelay: 1, onLongPressStart: held });
  try {
    for (const scroller of [content, target, host, document, window, toolbar]) {
      content.dispatchEvent(new PointerEvent("pointerdown", {
        isPrimary: true, pointerId: 7, button: 0, pointerType: "touch", bubbles: true, composed: true
      }));
      scroller.dispatchEvent(new Event("scroll"));
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(held).toHaveBeenCalledTimes(scroller === toolbar ? 1 : 0);
      gesture.cancel();
    }
  } finally {
    gesture.destroy();
    host.remove();
  }
});
