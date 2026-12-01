import type { MindMapBounds } from "../overview/types";
import type { SimpleInstance } from "../../vendor/types";
import { boundedPan, clampMindMapZoom, wheelPixels, wheelZoomStep } from "./math";

/** Safari's pinch event: `scale` is relative to the gesture's start. */
interface MindMapPinchEvent extends UIEvent {
  /** Pinch scale since `gesturestart`. */ readonly scale: number;
  /** Pointer position between the fingers. */ readonly clientX: number;
  /** Pointer position between the fingers. */ readonly clientY: number;
}

/**
 * Owns mount measurement, wheel and pinch input without document invalidations. Like design
 * tools: two-finger scrolling pans, a pinch or Ctrl/⌘ + wheel zooms around the pointer.
 * @param instance - Initialized renderer.
 * @param mount - Connected container and clipping boundary.
 * @param composing - Native input lifecycle guard.
 * @param pressing - Whether a pointer gesture is in progress; wheel input waits until it ends.
 * @returns Viewport operations and cleanup.
 */
export function bindMindMapViewport(instance: SimpleInstance, mount: HTMLElement, composing: () => boolean, pressing: () => boolean = () => false) {
  let dx = 0, dy = 0, zoom = 0, anchorX = 0, anchorY = 0;
  // Safari pinch: absolute target scale of the latest event, and the scale it started from.
  let pinchTarget = 0, pinchBase = 0;
  let resizePending = false;
  let width = mount.clientWidth, height = mount.clientHeight;
  /** Centers the current content bounds at the existing scale. */
  function center(): void {
    const bounds = instance.draw.bbox();
    instance.view.translateXY(instance.width / 2 - (bounds.x + bounds.width / 2) * instance.view.scale - instance.view.x,
      instance.height / 2 - (bounds.y + bounds.height / 2) * instance.view.scale - instance.view.y);
  }
  /** @param scale - Target ratio. @param x - Anchor x. @param y - Anchor y. */
  function setZoom(scale: number, x = instance.width / 2, y = instance.height / 2): void {
    instance.view.setScale(clampMindMapZoom(scale), x, y);
  }
  /** @param bounds - Natural content range to fit with a visible edge margin. */
  function fitBounds(bounds: MindMapBounds): void {
    setZoom(Math.min(1, Math.max(1, instance.width - 96) / Math.max(1, bounds.width),
      Math.max(1, instance.height - 96) / Math.max(1, bounds.height)));
    instance.view.translateXY(instance.width / 2 - (bounds.x + bounds.width / 2) * instance.view.scale - instance.view.x,
      instance.height / 2 - (bounds.y + bounds.height / 2) * instance.view.scale - instance.view.y);
  }
  /** Fits the complete rendered forest and annotations. */
  function fit(): void { fitBounds(instance.draw.bbox()); }
  /** Applies a resize and the bounded wheel or pinch step as soon as its event arrives. */
  function flush(): void {
    if (resizePending) {
      resizePending = false;
      const nextWidth = mount.clientWidth, nextHeight = mount.clientHeight;
      if (nextWidth > 0 && nextHeight > 0 && (nextWidth !== width || nextHeight !== height)) {
        width = nextWidth; height = nextHeight; instance.resize();
      }
    }
    if (!composing()) {
      if (pinchTarget) setZoom(pinchTarget, anchorX, anchorY);
      else if (zoom) setZoom(instance.view.scale * Math.exp(Math.max(-0.5, Math.min(0.5, zoom))), anchorX, anchorY);
      if (dx || dy) instance.view.translateXY(...boundedPan(dx, dy));
    }
    dx = dy = zoom = pinchTarget = 0;
  }
  /** @param event - Pointer position. Records the zoom anchor in mount coordinates. */
  function anchor(event: { readonly clientX: number; readonly clientY: number }): void {
    const rect = mount.getBoundingClientRect();
    anchorX = event.clientX - rect.left; anchorY = event.clientY - rect.top;
  }
  /** @param event - Wheel event owned by this surface, never the surrounding page. */
  function wheel(event: WheelEvent): void {
    event.preventDefault(); event.stopImmediatePropagation();
    // A trackpad emits scroll from a resting second finger or inertia while a topic is dragged.
    if (composing() || pressing() || (event.target as Element).closest("[contenteditable]")) return;
    // The native overlay uses client coordinates. Commit before moving its SVG anchor.
    instance.renderer.textEdit.hideEditTextBox();
    const x = wheelPixels(event.deltaX, event.deltaMode, instance.width);
    const y = wheelPixels(event.deltaY, event.deltaMode, instance.height);
    if (event.ctrlKey || event.metaKey) {
      // Chrome reports a trackpad pinch as Ctrl + wheel; Safari's own pinch events own zoom meanwhile.
      if (pinchBase) return;
      anchor(event); zoom += wheelZoomStep(y);
    } else {
      dx -= event.shiftKey && !x ? y : x;
      dy -= event.shiftKey && !x ? 0 : y;
    }
    flush();
  }
  /** @param event - Safari / WebKit pinch start; the page's own zoom stays disabled. */
  function pinchStart(event: Event): void {
    event.preventDefault();
    if (composing()) return;
    instance.renderer.textEdit.hideEditTextBox();
    pinchBase = instance.view.scale;
  }
  /** @param event - Safari / WebKit pinch progress. */
  function pinch(event: Event): void {
    event.preventDefault();
    if (!pinchBase || composing()) return;
    const gesture = event as MindMapPinchEvent;
    anchor(gesture); pinchTarget = pinchBase * gesture.scale;
    flush();
  }
  /** @param event - Safari / WebKit pinch end. */
  function pinchEnd(event: Event): void { event.preventDefault(); pinchBase = 0; }
  const observer = new ResizeObserver(() => { resizePending = true; flush(); });
  observer.observe(mount);
  mount.addEventListener("wheel", wheel, { capture: true, passive: false });
  mount.addEventListener("gesturestart", pinchStart, { passive: false });
  mount.addEventListener("gesturechange", pinch, { passive: false });
  mount.addEventListener("gestureend", pinchEnd, { passive: false });
  return {
    setZoom, fit, fitBounds, center,
    /** Releases listeners and cancels pending resize/gesture work before vendor disposal. */
    dispose(): void {
      observer.disconnect();
      mount.removeEventListener("wheel", wheel, true);
      mount.removeEventListener("gesturestart", pinchStart);
      mount.removeEventListener("gesturechange", pinch);
      mount.removeEventListener("gestureend", pinchEnd);
    },
  };
}
