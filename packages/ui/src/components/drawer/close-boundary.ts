import type { QuireKitDrawerCloseReason, QuireKitDrawerCloseRequest, QuireKitDrawerRootApi } from "./types";
import type { DrawerCloseBoundaryOptions } from "./types";

/**
 * Route outside interactions through the same close gate in both hosts.
 * @param event - Interaction delivered by the active drawer layer.
 * @param enabled - Whether this task allows outside dismissal.
 * @param requestClose - The drawer's synchronous close gate.
 */
export function handleDrawerInteractOutside(
  event: CustomEvent<{ originalEvent: PointerEvent | FocusEvent }>,
  enabled: boolean,
  requestClose: QuireKitDrawerRootApi["requestClose"]
): void {
  const original = event.detail.originalEvent;
  // iPhone Mirroring can send a mouse press at (-1, -1) on <html> before
  // the actual touch. Only the latter has a hit target in the viewport.
  const offscreenPress = original.type === "pointerdown" && "pointerType" in original &&
    original.pointerType === "mouse" && original.clientX === -1 && original.clientY === -1 &&
    original.target && "localName" in original.target && original.target.localName === "html";
  if (enabled && !event.defaultPrevented && !offscreenPress) requestClose("outside");
  event.preventDefault();
}

/**
 * Creates a synchronous close gate without owning a second open state machine.
 * @param options - Current model, request notification, and accepted transition.
 * @returns The common task and interaction close entry.
 */
export function createDrawerCloseBoundary(options: DrawerCloseBoundaryOptions): QuireKitDrawerRootApi {
  let requesting = false;

  /**
   * Keeps reentrant listeners from executing or closing a task twice.
   * @param reason - Entry requesting the transition.
   * @returns Whether the current request was accepted.
   */
  function requestClose(reason: QuireKitDrawerCloseReason = "programmatic"): boolean {
    if (requesting || !options.isOpen()) return false;
    requesting = true;
    let prevented = false;
    const request: QuireKitDrawerCloseRequest = {
      reason,
      get defaultPrevented() { return prevented; },
      /** Rejects this close intent before the model is updated. */
      preventDefault() { prevented = true; }
    };
    try {
      options.notify(request);
      if (prevented) return false;
      if (options.isOpen()) options.close();
      return true;
    } finally {
      requesting = false;
    }
  }

  return { requestClose };
}
