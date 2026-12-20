import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useQuireOverlayHost } from "@quirekit/ui/vue";

// Short touch viewports include landscape phones, without taking over portrait tablets.
const phoneQuery = "(max-width: 767px), (pointer: coarse) and (max-width: 960px) and (max-height: 500px)";

/**
 * Keep the composer above the soft keyboard even when only the visual viewport shrinks.
 * @param panel - Fixed chat surface in the editor's overlay host.
 * @param view - Window owning the editor.
 * @returns Cleanup for the visible lifetime of this conversation.
 */
function followViewport(panel: HTMLElement, view: Window): () => void {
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

/**
 * A retained editor may detach or hide the mount without destroying its conversation.
 * Observe the original slot only on phones so the portal follows that lifetime too.
 * @returns Mount and panel refs, display mode and the editor's overlay destination.
 */
export function usePhoneChat() {
  const anchor = ref<HTMLElement>();
  const panel = ref<HTMLElement>();
  const phone = ref(false);
  const visible = ref(false);
  const { target } = useQuireOverlayHost();
  let media: MediaQueryList | undefined;
  let observer: ResizeObserver | undefined;
  let frame = 0;

  /** Sync the portal before paint when the owner switches panels or moves a retained mount. */
  function sync(): void {
    visible.value = phone.value && !!anchor.value?.getClientRects().length;
  }
  /** Changing screen class never changes the saved desktop layout. */
  function resize(): void {
    phone.value = media?.matches ?? false;
    observer?.disconnect();
    if (phone.value && anchor.value) observer?.observe(anchor.value);
    sync();
  }
  onMounted(() => {
    const view = anchor.value?.ownerDocument.defaultView;
    media = view?.matchMedia?.(phoneQuery);
    // Moving a panel from inside its size notification would invalidate the host's other observers.
    if (view?.ResizeObserver) observer = new view.ResizeObserver(() => {
      frame ||= view.requestAnimationFrame(() => { frame = 0; sync(); });
    });
    media?.addEventListener("change", resize);
    resize();
    // Imperative editor adapters attach their mount immediately after Vue has mounted.
    if (phone.value && !visible.value) void nextTick(sync);
  });
  onBeforeUnmount(() => {
    observer?.disconnect();
    if (frame) anchor.value?.ownerDocument.defaultView?.cancelAnimationFrame(frame);
    media?.removeEventListener("change", resize);
  });

  watch([visible, target], ([active], _, cleanup) => {
    const surface = panel.value;
    const view = surface?.ownerDocument.defaultView;
    if (!active || !surface || !view) return;
    const stop = followViewport(surface, view);
    // Exclude the underlying editor from focus order while leaving overlay menus usable.
    const host = typeof target.value === "string" ? surface.ownerDocument.querySelector(target.value) : target.value;
    let owner = anchor.value;
    while (owner && owner.parentElement !== host) owner = owner.parentElement ?? undefined;
    const background = owner && !owner.inert ? owner : undefined;
    const previous = surface.ownerDocument.activeElement;
    if (background) background.inert = true;
    surface.focus({ preventScroll: true });
    cleanup(() => {
      stop();
      if (background) background.inert = false;
      if (phone.value && previous instanceof view.HTMLElement && previous.isConnected
        && surface.ownerDocument.activeElement === surface.ownerDocument.body) previous.focus({ preventScroll: true });
    });
  }, { flush: "post" });
  return { anchor, panel, phone, visible, target };
}
