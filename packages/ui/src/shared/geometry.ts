/** Shared content-box budget for lightweight anchored surfaces; Ark owns available space. A panel with fixed parts may raise the limit. */
export const anchoredSurfaceStyle = Object.freeze({
  maxHeight: "min(var(--qk-anchored-surface-limit, 60dvh), var(--available-height, calc(100dvh - 16px)))"
});

/** A menu opened at the pointer fills the free space beside it, scrolling only when that is too short. */
export const pointerSurfaceStyle = Object.freeze({
  maxHeight: "min(var(--qk-anchored-surface-limit, 100dvh), var(--available-height, calc(100dvh - 16px)))"
});

/**
 * Observe the host in its own window. Hidden workspaces keep their last visible layout.
 * @param element - Mounted control or workspace.
 * @param limit - Largest CSS width for compact controls.
 * @param change - Receive the layout for positive widths only.
 * @returns Cleanup for target replacement or unmount.
 */
export function observeNarrowLayout(element: HTMLElement, limit: number, change: (narrow: boolean) => void): () => void {
  const Observer = element.ownerDocument.defaultView?.ResizeObserver;
  /** @param width - Unscaled layout width. */
  function update(width: number): void { if (width > 0) change(width <= limit); }
  update(element.clientWidth);
  if (!Observer) return () => {};
  const observer = new Observer(([entry]) => { if (entry) update(entry.contentRect.width); });
  observer.observe(element);
  return () => observer.disconnect();
}
