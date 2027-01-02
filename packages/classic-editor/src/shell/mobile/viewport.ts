import type { ClassicMobileVisualFrame, ClassicMobileVisualSample } from "./types";

/**
 * Intersects the host with the visual viewport in client coordinates.
 *
 * Chromium measures client rects from the layout viewport and WebKit from the
 * visual viewport, so `visualViewport.offsetTop` cannot be compared with a client
 * rect directly. Both engines agree on document coordinates: the visual top is
 * its `pageTop` shifted by the document origin's client position.
 *
 * @param host - Host rectangle in client coordinates.
 * @param visual - Visual viewport sample taken in the same measurement.
 * @returns Root offset inside the host and the visible height.
 */
export function resolveClassicMobileVisualFrame(
  host: Pick<DOMRectReadOnly, "top" | "bottom">,
  visual: ClassicMobileVisualSample
): ClassicMobileVisualFrame {
  const visualTop = visual.pageTop + visual.documentTop;
  const top = Math.max(host.top, visualTop);
  return {
    offset: Math.max(0, top - host.top),
    height: Math.max(0, Math.min(host.bottom, visualTop + visual.height) - top)
  };
}

/** Widest document shell shown as the phone layout on a touch device. */
const touchWidth = 768;
/** Widest one with a mouse, where the command bar folds what does not fit instead. */
const pointerWidth = 480;

/**
 * Shared container breakpoint for the whole document shell, including its command surface.
 * @param win - Window owning the shell.
 * @returns Widest shell that uses the phone layout with the device's main input.
 */
export function classicMobileWidth(win: Window): number {
  return win.matchMedia?.("(pointer: coarse)").matches ? touchWidth : pointerWidth;
}

/**
 * @param root - Document shell in client space.
 * @param host - Stable parent unaffected by the keyboard's height adjustment.
 * @returns Whether to show a single title row and the editing bar.
 */
export function applyClassicVisualFrame(root: HTMLElement, host: HTMLElement): boolean {
  const win = root.ownerDocument.defaultView!;
  const rect = host.getBoundingClientRect();
  const compact = rect.width > 0 && rect.width <= classicMobileWidth(win);
  root.dataset.layout = compact ? "compact" : "desktop";
  const visual = win.visualViewport;
  if (compact && visual && visual.scale === 1) {
    const visible = resolveClassicMobileVisualFrame(rect, {
      pageTop: visual.pageTop,
      height: visual.height,
      documentTop: root.ownerDocument.documentElement.getBoundingClientRect().top
    });
    root.style.setProperty("--qk-classic-visual-height", `${visible.height}px`);
    root.style.setProperty("--qk-classic-visual-top", `${visible.offset}px`);
    // The root already follows the visual viewport; selection scrolling that
    // moved the window would only push it under the keyboard.
    root.dataset.qkScrollBoundary = "";
  } else {
    root.style.removeProperty("--qk-classic-visual-height");
    root.style.removeProperty("--qk-classic-visual-top");
    delete root.dataset.qkScrollBoundary;
  }
  return compact;
}
