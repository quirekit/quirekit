// Short touch viewports include landscape phones, without taking over portrait tablets.
export const chatPhoneQuery = "(max-width: 767px), (pointer: coarse) and (max-width: 960px) and (max-height: 500px)";

/**
 * Follow the original slot independently of the phone surface, which may live outside its editor.
 * @param anchor - One-pixel marker retained for the lifetime of the conversation.
 * @param notify - Apply the responsive layout and the current host visibility.
 * @returns Cleanup for the mount, including deferred attachment and pending frame callbacks.
 */
export function watchChatSlot(anchor: HTMLElement, notify: (phone: boolean, visible: boolean) => void): () => void {
  const view = anchor.ownerDocument.defaultView;
  const media = view?.matchMedia?.(chatPhoneQuery);
  if (!view || !media) return () => {};
  let frame = 0, active = true;
  let phone: boolean | undefined, visible: boolean | undefined;
  /** A hidden or detached editor must never leave an orphan floating above the document. */
  function sync(): void {
    if (!active || !media) return;
    const shown = media.matches && !!anchor.getClientRects().length;
    if (phone === media.matches && visible === shown) return;
    phone = media.matches;
    visible = shown;
    notify(phone, visible);
  }
  // Updating the overlay during a size notification can invalidate other editor observers.
  const observer = view.ResizeObserver && new view.ResizeObserver(() => {
    frame ||= view.requestAnimationFrame(() => { frame = 0; sync(); });
  });
  /** Desktop panes remain inline and do not need continuous size observation. */
  function resize(): void {
    observer?.disconnect();
    if (media?.matches) observer?.observe(anchor);
    sync();
  }
  media.addEventListener("change", resize);
  resize();
  // Imperative hosts may attach the element immediately after mounting their framework.
  if (media.matches && !visible) queueMicrotask(sync);
  return () => {
    active = false;
    observer?.disconnect();
    if (frame) view.cancelAnimationFrame(frame);
    media.removeEventListener("change", resize);
  };
}

/**
 * Keep the editor out of keyboard navigation without disabling the overlay's menus.
 * @param anchor - Original editor slot.
 * @param panel - Visible phone conversation.
 * @param host - Destination of the phone overlay.
 * @returns Cleanup to restore the previous focus and release only the inert flag we added.
 */
export function activateChatPhone(anchor: HTMLElement, panel: HTMLElement, host: HTMLElement): () => void {
  const doc = panel.ownerDocument;
  const view = doc.defaultView;
  if (!view) return () => {};
  const stop = followChatViewport(panel, view);
  const previous = doc.activeElement;
  let owner: HTMLElement | null = anchor;
  while (owner && !owner.parentElement?.contains(host)) owner = owner.parentElement;
  const background = owner && !owner.inert && !owner.contains(panel) ? owner : undefined;
  if (background) background.inert = true;
  // A retained surface can still be hidden until its framework applies visibility directives.
  let active = true;
  queueMicrotask(() => {
    if (active && panel.isConnected && !panel.contains(doc.activeElement)) panel.focus({preventScroll:true});
  });
  return () => {
    active = false;
    stop();
    if (background) background.inert = false;
    if (previous instanceof view.HTMLElement && previous.isConnected && !panel.contains(previous)
      && (doc.activeElement === doc.body || panel.contains(doc.activeElement))
      && view.matchMedia?.(chatPhoneQuery).matches) previous.focus({preventScroll:true});
  };
}

/**
 * Keep the composer above the soft keyboard even when only the visual viewport shrinks.
 * @param panel - Fixed chat surface in the editor's overlay host.
 * @param view - Window owning the editor.
 * @returns Cleanup for the visible lifetime of this conversation.
 */
export function followChatViewport(panel: HTMLElement, view: Window): () => void {
  const viewport = view.visualViewport;
  if (!viewport) return () => {};
  let frame = 0;
  /** Browser chrome and the keyboard can change both the available height and its origin. */
  function measure(): void {
    frame = 0;
    if (!viewport || viewport.scale !== 1) return;
    panel.style.setProperty("--chat-top", viewport.offsetTop + "px");
    panel.style.setProperty("--chat-height", viewport.height + "px");
  }
  /** Combine resize and scroll notifications for the same visual frame. */
  function schedule(): void { frame ||= view.requestAnimationFrame(measure); }
  measure();
  viewport.addEventListener("resize", schedule);
  viewport.addEventListener("scroll", schedule);
  return () => {
    view.cancelAnimationFrame(frame);
    viewport.removeEventListener("resize", schedule);
    viewport.removeEventListener("scroll", schedule);
    panel.style.removeProperty("--chat-top");
    panel.style.removeProperty("--chat-height");
  };
}
