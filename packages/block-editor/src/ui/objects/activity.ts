import type { EditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/controls";
import type { RichContentSurface } from "../../rich-content/types";
import { claimBlockObjectToolbar, releaseBlockObjectToolbar } from "./ownership";
import { observeBlockObjectSelection } from "../../rich-content/selection";

/**
 * Own hover, focus and selection across one object and its portalled tools.
 * @param surface - Retained node view.
 * @param publish - Client-space anchor for the single active toolbar, or null when hidden.
 * @param enabled - Whether this object has any commands.
 * @param pinned - Keep controls reachable while an embedded page owns input.
 * @returns Input handlers, permission updates and cleanup.
 */
export function bindBlockObjectActivity(surface: RichContentSurface, publish: (anchor: EditorUIAnchoredOverlayAnchor | null) => void,
  enabled: boolean, pinned: boolean) {
  let observer: ResizeObserver | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sourceHover = false, toolHover = false, toolFocus = false, menuOpen = false;
  let selected = false;
  const root = surface.dom;
  /** Measures this object only; scrolling uses the overlay's retained document-local geometry. @returns Current client anchor. */
  function measure(): EditorUIAnchoredOverlayAnchor | null {
    if (!root.isConnected || !observer) return null;
    const rect = root.getBoundingClientRect();
    const next = { x: rect.x + rect.width / 2, y: rect.y, rects: [{ x: rect.x, y: rect.y, width: rect.width, height: rect.height }] };
    return next;
  }
  /** Cancels the pointer crossing grace period without delaying geometry updates. */
  function clear(): void { if (timer !== undefined) { clearTimeout(timer); timer = undefined; } }
  /** Only this visible object listens for movement. Selection changes do no layout work. */
  function update(): void { publish(measure()); }
  /** Release geometry before notifying the host that another object owns the controls. */
  function hide(): void {
    clear();
    observer?.disconnect(); observer = undefined;
    surface.editor.off("update", update);
    toolHover = toolFocus = menuOpen = false;
    publish(null);
  }
  /** Claim without changing selection or repeatedly measuring an already active object. */
  function activate(): void {
    clear();
    if (!enabled || observer || !claimBlockObjectToolbar(surface.editor, root, hide)) return;
    observer = new ResizeObserver(update);
    observer.observe(root);
    surface.editor.on("update", update);
    update();
  }
  /** Hides only after both the source and the floating controls have been left. */
  function settle(): void {
    if (!observer) return;
    clear(); timer = setTimeout(() => {
      timer = undefined;
      const focused = root.contains(root.ownerDocument.activeElement);
      if (!sourceHover && !toolHover && !toolFocus && !menuOpen && !selected && !pinned && !focused) releaseBlockObjectToolbar(surface.editor, root);
    }, 220);
  }
  /** @param event - Nested nodes claim their own tools rather than exposing the outer container. */
  function enter(event: Event): void {
    if (!(event.target instanceof Element) || event.target.closest("[data-qk-rich]") !== root) return;
    sourceHover = event.type === "pointerover" || sourceHover; activate();
  }
  /** Leaves space for the pointer to cross the small gap above the source. */
  function leave(): void { sourceHover = false; settle(); }
  /** @param inside - Whether the pointer is in the teleported toolbar. */
  function hover(inside: boolean): void { toolHover = inside; if (inside) activate(); else settle(); }
  /** @param inside - Whether keyboard focus is in the toolbar. */
  function focus(inside: boolean): void { toolFocus = inside; if (inside) activate(); else settle(); }
  /** @param expanded - Whether a toolbar child popup owns focus. */
  function popup(expanded: boolean): void { menuOpen = expanded; if (expanded) activate(); else settle(); }

  /** @param available - Commands allowed by the current document policy. @param keep - The inner page owns input. */
  function configure(available: boolean, keep: boolean): void {
    const unpinned = pinned && !keep;
    enabled = available; pinned = keep;
    if (!enabled) releaseBlockObjectToolbar(surface.editor, root);
    else if (unpinned) settle();
  }
  const releaseSelection = observeBlockObjectSelection(root, value => {
    if (selected === value) return;
    selected = value;
    if (value) activate(); else settle();
  });
  root.addEventListener("pointerover", enter); root.addEventListener("pointerleave", leave);
  root.addEventListener("focusin", enter); root.addEventListener("focusout", settle);
  /** Release the observer, permission lease and all listeners before the view is reused. */
  function dispose(): void {
    releaseSelection(); clear(); releaseBlockObjectToolbar(surface.editor, root);
    root.removeEventListener("pointerover", enter); root.removeEventListener("pointerleave", leave);
    root.removeEventListener("focusin", enter); root.removeEventListener("focusout", settle);
  }
  return { measure, hover, focus, popup, configure, dispose };
}
