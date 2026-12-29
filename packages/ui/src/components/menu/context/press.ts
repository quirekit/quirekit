import { mountSurfaceGesture } from "../../selection-gesture/mount";

/**
 * A controlled menu can stay closed across both press and release, so its
 * visibility alone cannot cancel an outstanding hold. Keep the public trigger
 * attributes, point positioning and context handler, and let one recognizer
 * own all phases of the touch/pen gesture in both frameworks.
 * @param props - Public context-trigger bindings from the menu provider.
 * @returns Bindings for the region without a second pointer recognizer.
 */
export function contextMenuRegionBindings<T extends object>(props: T): T {
  const region = { ...props };
  for (const name of Object.keys(region)) {
    if (/^onpointer(?:down|up|move|cancel)$/iu.test(name)) Reflect.deleteProperty(region, name);
  }
  return region;
}

/**
 * @param target - Mounted context trigger.
 * @returns Cleanup for held input, listeners and timers.
 */
export function bindContextMenuPress(target: HTMLElement): () => void {
  const owner = target.ownerDocument.defaultView!;
  const press = mountSurfaceGesture({
    target, longPressDelay: 700, ignore: event => event.defaultPrevented
  }, (origin, { point }) => {
    // Capture handlers use the original row or drawing to select the intended object.
    if (!target.isConnected || !target.contains(origin)) return;
    origin.dispatchEvent(new owner.MouseEvent("contextmenu", {
      bubbles: true, cancelable: true, button: 2, clientX: point.x, clientY: point.y
    }));
  });
  return () => press.destroy();
}
