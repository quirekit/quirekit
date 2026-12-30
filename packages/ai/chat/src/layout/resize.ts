import { bindQuireResizeGrip } from "@quirekit/ui/shared";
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
  let host: HTMLElement | undefined;
  let observer: ResizeObserver | undefined;
  let measurement = 0;
  let mounted = true;
  /** @returns Current limits of this layout's track; reads layout. */
  const limits = () => measurePanel(host!, layout, panel.clientWidth);
  /** Limits read when the last drag or key began; drag samples reuse them without reading layout. */
  let measured: ReturnType<typeof measurePanel> | undefined;
  const separator = bindQuireResizeGrip({
    grip,
    enabled: () => host !== undefined,
    measure: () => {
      const { min, max, now, preferred } = measured = limits();
      return { min, max, now, chosen: preferred };
    },
    direction: () => (measured ??= limits()).direction < 0 ? -1 : 1,
    update: width => { applyPanelWidth(host!, layout, width, measured ??= limits()); },
    notify: state => { if (mounted && host) notify(state); }
  });

  /** Observe the available track even when a chat was mounted off the document. */
  function refresh(): void {
    if (separator.isDragging() || !panel.clientWidth) return;
    if (!host) {
      host = panel.closest<HTMLElement>("[data-qk-chat-resize]") ?? undefined;
      if (!host) {
        // A host with its own splitter never needs our resize observation.
        if (panel.isConnected) observer?.disconnect();
        return;
      }
      observer?.observe(widthSource(host));
    }
    const current = limits();
    if (mounted) notify({ min: current.min, max: current.max, now: current.now, dragging: false });
    if (current.preferred !== undefined) applyPanelWidth(host, layout, current.preferred, current);
  }

  if (view.ResizeObserver) {
    // Re-clamping an observed track can change its size. Publish in the
    // next frame, outside the observer's delivery cycle.
    observer = new view.ResizeObserver(() => {
      if (!measurement && !separator.isDragging()) measurement = view.requestAnimationFrame(() => {
        measurement = 0;
        refresh();
      });
    });
    observer.observe(panel);
  }
  refresh();
  return () => {
    mounted = false;
    separator.destroy();
    observer?.disconnect();
    view.cancelAnimationFrame(measurement);
  };
}
