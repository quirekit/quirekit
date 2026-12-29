import type { AiChatLayout } from "../mount/types";
import { applyPanelWidth, measurePanel, widthSource } from "./width";
import type { ChatResizeState } from "./types";

/** @param locale - Workspace language. @returns Instructions for pointer and keyboard users. */
export function chatResizeLabels(locale: "zh-CN" | "en") {
  return locale === "zh-CN"
    ? { label:"调整助手面板宽度", title:"拖动或按左右方向键调整宽度，双击或按回车恢复默认" }
    : { label:"Resize assistant panel", title:"Drag or use arrow keys to resize. Double-click or press Enter to reset." };
}

/**
 * @param grip - Mounted separator in the chat surface.
 * @param layout - Host-selected position for this binding.
 * @param notify - Update accessible bounds and pointer status.
 * @returns Cleanup that cancels active drags, observations, queued frames and listeners.
 */
export function bindChatResize(grip: HTMLElement, layout: AiChatLayout, notify: (state: ChatResizeState) => void): () => void {
  const panel = grip.parentElement!;
  const view = grip.ownerDocument.defaultView;
  if (!view || !panel) return () => {};
  let bounds = { min: 0, max: 0, now: 0 };
  let host: HTMLElement | undefined;
  let observer: ResizeObserver | undefined;
  let drag: { id: number; start: number; layout: AiChatLayout; limits: ReturnType<typeof measurePanel> } | undefined;
  let frame = 0;
  let measurement = 0;
  let mounted = true;
  /** Do not notify a released view during drag cleanup. */
  const publish = () => { if (mounted) notify({ ...bounds, dragging: !!drag }); };

  /** Observe the available track even when a chat was mounted off the document. */
  function refresh(): void {
    if (drag || !panel.clientWidth) return;
    if (!host) {
      host = panel.closest<HTMLElement>("[data-qk-chat-resize]") ?? undefined;
      if (!host) {
        // A host with its own splitter never needs our resize observation.
        if (panel.isConnected) observer?.disconnect();
        return;
      }
      observer?.observe(widthSource(host));
    }
    const limits = measurePanel(host, layout, panel.clientWidth);
    bounds = { min: limits.min, max: limits.max, now: limits.now };
    publish();
    if (limits.preferred !== undefined) applyPanelWidth(host, layout, limits.preferred, limits);
  }

  /**
   * @param event - Primary press on the document-facing edge.
   */
  function start(event: PointerEvent): void {
    if (!host || event.button !== 0 || !event.isPrimary || drag) return;
    event.preventDefault();
    event.stopPropagation();
    const limits = measurePanel(host, layout, panel.clientWidth);
    grip.focus({ preventScroll: true });
    grip.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, start: event.clientX, layout, limits };
    publish();
  }

  /**
   * Resolve movement from the initial edge, avoiding layout reads between pointer samples.
   * @param x - Latest pointer position in viewport coordinates.
   */
  function update(x: number): void {
    if (!drag || !host) return;
    const { layout, limits, start } = drag;
    const delta = Math.round(x - start) * limits.direction;
    const next = delta ? limits.clamp(limits.now + delta) : limits.preferred;
    bounds.now = next ?? limits.now;
    applyPanelWidth(host, layout, next, limits);
    publish();
  }

  /** @param event - Latest captured sample, coalesced to one write per paint. */
  function move(event: PointerEvent): void {
    if (drag?.id !== event.pointerId) return;
    const view = host!.ownerDocument.defaultView!;
    view.cancelAnimationFrame(frame);
    frame = view.requestAnimationFrame(() => update(event.clientX));
  }

  /** @param event - Commit on release, revert on interruption or Escape. */
  function finish(event?: PointerEvent): void {
    if (!drag || !host || (event && drag.id !== event.pointerId)) return;
    host.ownerDocument.defaultView!.cancelAnimationFrame(frame);
    update(event?.type === "pointerup" ? event.clientX : drag.start);
    const id = drag.id;
    drag = undefined;
    publish();
    if (grip.hasPointerCapture(id)) grip.releasePointerCapture(id);
  }

  /** Restore the responsive default for this layout only. */
  function reset(): void {
    if (host) applyPanelWidth(host, layout, undefined, measurePanel(host, layout, bounds.now));
  }

  /** @param event - Physical direction keys move the divider toward the pressed arrow. */
  function keydown(event: KeyboardEvent): void {
    if (!host) return;
    if (drag && event.key === "Escape") finish();
    else if (event.key === "Enter") reset();
    else if (!drag && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      const limits = measurePanel(host, layout, panel.clientWidth);
      const step = (event.shiftKey ? 40 : 10) * (event.key === "ArrowLeft" ? -1 : 1);
      const width = event.key === "Home" ? limits.min : event.key === "End" ? limits.max
        : limits.now + step * limits.direction;
      applyPanelWidth(host, layout, limits.clamp(width), limits);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  if (view.ResizeObserver) {
    // Re-clamping an observed track can change its size. Publish in the
    // next frame, outside the observer's delivery cycle.
    observer = new view.ResizeObserver(() => {
      if (!measurement && !drag) measurement = view.requestAnimationFrame(() => {
        measurement = 0;
        refresh();
      });
    });
    observer.observe(panel);
  }
  refresh();

  /** @param event - Reset the local choice without selecting content in the underlying editor. */
  function doubleClick(event: MouseEvent): void {
    if (!host) return;
    event.preventDefault();
    event.stopPropagation();
    reset();
  }
  grip.addEventListener("pointerdown", start);
  grip.addEventListener("pointermove", move);
  grip.addEventListener("pointerup", finish);
  grip.addEventListener("pointercancel", finish);
  grip.addEventListener("lostpointercapture", finish);
  grip.addEventListener("dblclick", doubleClick);
  grip.addEventListener("keydown", keydown);
  return () => {
    mounted = false;
    finish();
    observer?.disconnect();
    view.cancelAnimationFrame(measurement);
    grip.removeEventListener("pointerdown", start);
    grip.removeEventListener("pointermove", move);
    grip.removeEventListener("pointerup", finish);
    grip.removeEventListener("pointercancel", finish);
    grip.removeEventListener("lostpointercapture", finish);
    grip.removeEventListener("dblclick", doubleClick);
    grip.removeEventListener("keydown", keydown);
  };
}
