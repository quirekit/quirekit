import type { AiChatLayout } from "../../mount/types";

// Panels can be unmounted while the editor lives. A temporary reduction in
// available space must never replace the user's choice for this layout.
const choices = new WeakMap<HTMLElement, Partial<Record<AiChatLayout, number>>>();

/**
 * Find the stable inline extent before the assistant takes its share.
 * @param host - Editor frame opting in to assistant resizing.
 * @returns Element whose width is independent of the panel width.
 */
export function widthSource(host: HTMLElement): HTMLElement {
  if (host.dataset.qkChatResize === "viewport") return host.ownerDocument.documentElement;
  if (host.dataset.qkChatResize === "parent") return host.parentElement ?? host;
  return host;
}

/**
 * Compute the usable range in CSS pixels, leaving room for document controls.
 * @param host - Frame that owns the document and its assistant.
 * @param layout - Current docked or expanded layout.
 * @param rendered - Width of the workspace before the first manual adjustment.
 * @returns Current limits, preferred width and physical direction of expansion.
 */
export function measurePanel(host: HTMLElement, layout: AiChatLayout, rendered: number) {
  const style = host.ownerDocument.defaultView!.getComputedStyle(host);
  const available = widthSource(host).clientWidth;
  const reserve = Number.parseFloat(style.getPropertyValue("--qk-ai-chat-reserve")) || 360;
  const minimum = layout === "side" ? 280 : 440;
  const max = Math.min(layout === "side" ? 720 : 1440, available, Math.max(minimum, available - reserve));
  const min = Math.min(minimum, max);
  const direction = (layout === "page") !== (style.direction === "rtl") ? 1 : -1;
  const preferred = choices.get(host)?.[layout];
  /** @param width - Requested track width. @returns Width within this host's current limits. */
  const clamp = (width: number) => Math.max(min, Math.min(max, Math.round(width)));
  // After the first adjustment use the track width. Reading the content box
  // for every nudge would repeatedly subtract the host's border.
  const now = preferred === undefined ? rendered : clamp(preferred);
  return { min, max, now, direction, preferred, clamp };
}

/**
 * Publish only a bounded width. Without a manual choice the host owns the responsive default.
 * @param host - Editor frame retained when a conversation closes.
 * @param layout - Layout whose track is being updated.
 * @param width - Requested size, or undefined to restore the default.
 * @param limits - Current bounds for this track.
 */
export function applyPanelWidth(
  host: HTMLElement, layout: AiChatLayout, width: number | undefined, limits: ReturnType<typeof measurePanel>
): void {
  const key = `--qk-ai-chat-resized-${layout}`;
  const sizes = choices.get(host) ?? {};
  if (width === undefined) {
    delete sizes[layout];
    host.style.removeProperty(key);
    return;
  }
  sizes[layout] = width;
  choices.set(host, sizes);
  const pixels = `${limits.clamp(width)}px`;
  if (host.style.getPropertyValue(key) !== pixels) host.style.setProperty(key, pixels);
}
