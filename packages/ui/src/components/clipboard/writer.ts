import type { ClipboardFeedback, ClipboardWriteRequest } from "./types";

/**
 * Serialize system clipboard writes and keep feedback attached to the displayed source.
 * @param update - Publish a feedback transition to the active framework.
 * @returns One writer per mounted copy control, with source and lifecycle cleanup.
 */
export function createClipboardWriter(update: (state: ClipboardFeedback) => void) {
  let pending: ClipboardWriteRequest | undefined;
  let source = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Invalidate stale feedback while an outstanding browser write still owns the lock. */
  function reset(): void {
    source++;
    clearTimeout(timer);
    if (!pending) update("idle");
  }

  /** Abandon an outstanding request without notifying a component leaving the tree. */
  function dispose(): void {
    pending = undefined;
    clearTimeout(timer);
  }

  /**
   * Read and write in the activation turn to preserve browser clipboard permission.
   * @param request - Current source and notification callbacks.
   * @returns Completion after the browser write or handled rejection.
   */
  async function copy(request: ClipboardWriteRequest): Promise<void> {
    if (pending) return;
    const identity = source;
    pending = request;
    clearTimeout(timer);
    update("copying");
    let value = "";
    try {
      value = request.readValue();
      if (value) {
        const clipboard = request.ownerDocument
          ? request.ownerDocument.defaultView?.navigator.clipboard
          : navigator.clipboard;
        if (!clipboard?.writeText) throw new Error("Clipboard API is unavailable");
        await clipboard.writeText(value);
      }
    } catch (error) {
      if (pending !== request) return;
      pending = undefined;
      if (identity !== source) return update("idle");
      update("error");
      request.onError({ value, error });
      return;
    }
    if (pending !== request) return;
    pending = undefined;
    if (!value || identity !== source) return update("idle");
    update("copied");
    timer = setTimeout(() => update("idle"), request.timeout);
    request.onSuccess();
  }

  return { copy, reset, dispose };
}
