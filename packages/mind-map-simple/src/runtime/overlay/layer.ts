import type { SimpleInstance } from "../../vendor/types";

/** Marks the canvas overlay so canvas gestures leave presses on its controls alone. */
export const MIND_MAP_OVERLAY_ATTRIBUTE = "data-qk-mind-overlay";

/** Events that stay inside the overlay; wheel still reaches the canvas so it can pan. */
const OWNED_EVENTS = ["pointerdown", "mousedown", "click", "dblclick", "contextmenu", "keydown", "keyup", "copy", "cut", "paste"];

/**
 * Creates the layer that hosts on-canvas controls (quick-add handles, the selection toolbar). It
 * carries the view translation, applied in the same call that moves the drawing, so children placed
 * at `world × scale` follow panning without waiting for a frame. Scale is left to the children so
 * their own size stays constant at every zoom.
 * @param instance - Owned renderer. @param mount - Canvas boundary that hosts the layer.
 * @returns Layer element and cleanup.
 */
export function createMindMapOverlay(instance: SimpleInstance, mount: HTMLElement) {
  const element = mount.ownerDocument.createElement("div");
  element.setAttribute(MIND_MAP_OVERLAY_ATTRIBUTE, "");
  element.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;z-index:2;pointer-events:none;";
  /** Mirrors the drawing's translation. */
  function sync(): void { element.style.transform = `translate(${instance.view.x}px,${instance.view.y}px)`; }
  instance.on("view_data_change", sync);
  // Keys, clicks and clipboard on overlay controls belong to them, not to the canvas shortcuts.
  const own = (event: Event) => event.stopPropagation();
  for (const type of OWNED_EVENTS) element.addEventListener(type, own);
  mount.append(element); sync();
  return {
    element,
    /** Removes the layer and its subscription. */
    dispose(): void { instance.off("view_data_change", sync); element.remove(); },
  };
}
