import type { QuireKitSplitterHandle, SplitterDragHandle } from "./types";

/**
 * Extend Ark's registry so a drag that starts in the expanded hit area can also be cancelled.
 * @param registry - Per-splitter registry, still responsible for hit testing and pointer tracking.
 * @param current - Live size commands for the mounted splitter.
 * @returns A local registry adapter that keeps keyboard and programmatic resizes independent.
 */
export function cancellableSplitterRegistry<R extends { register: (handle: SplitterDragHandle) => () => void }>(
  registry: R,
  current: () => Pick<QuireKitSplitterHandle, "getSizes" | "setSizes"> | null
): R {
  // Keep the original registry and its ownership of global pointer listeners intact.
  const adapter: R = Object.create(registry);
  adapter.register = handle => {
    const doc = handle.element.ownerDocument;
    let active = false;
    let initial: number[] | undefined;

    /** Release the shortcut when the pointer is lifted or the handle is unmounted. */
    function detach(): void {
      active = false;
      doc.removeEventListener("keydown", cancel, true);
      initial = undefined;
    }

    /** @param event - Escape during an active drag belongs to the splitter, before its enclosing dialog. */
    function cancel(event: KeyboardEvent): void {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented || !initial) return;
      event.preventDefault();
      event.stopPropagation();
      const snapshot = initial;
      detach();
      // Restore while still dragging so resizeEnd reports the restored sizes exactly once.
      current()?.setSizes(snapshot);
      handle.onDeactivate();
    }

    const unregister = registry.register({
      ...handle,
      /** @param point - Pointer origin within the expanded hit area. */
      onActivate(point) {
        active = true;
        initial = current()?.getSizes().slice();
        if (initial) doc.addEventListener("keydown", cancel, true);
        handle.onActivate(point);
      },
      /** Ignore physical release if Escape has already completed this gesture. */
      onDeactivate() {
        if (!active) return;
        detach();
        handle.onDeactivate();
      }
    });
    return () => { detach(); unregister(); };
  };
  return adapter;
}
