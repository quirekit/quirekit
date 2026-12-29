import type { EditorUIOverlayRect } from "../overlay/types";
import type { EditorUIContextCardBinding, EditorUIContextCardPlacement } from "./types";
import { placeEditorUIContextCard } from "./position";

/** @param binding Current anchor, coordinate owner and framework callbacks.
 * @returns Attachment for the measured surface and cleanup for this visible request. */
export function bindEditorUIContextCard({ props, layer, viewport, change, dismiss }: EditorUIContextCardBinding) {
  const document = props.root.ownerDocument;
  const view = document.defaultView!;
  let surface: HTMLElement | undefined;
  let retained: readonly EditorUIOverlayRect[] | null = null;
  let frame: number | undefined;
  let visible = false;
  let previous: EditorUIContextCardPlacement | undefined;

  /** @returns The visible area as viewport rectangle. */
  function boundary() {
    const element = viewport;
    const area = element?.getBoundingClientRect() ?? { left: 0, top: 0, right: view.innerWidth, bottom: view.innerHeight };
    const left = Math.max(area.left, 0), top = Math.max(area.top, 0);
    return { x: left, y: top, width: Math.min(area.right, view.innerWidth) - left, height: Math.min(area.bottom, view.innerHeight) - top };
  }

  /** Scroll projects retained fragments. Only a semantic change or viewport resize rereads the document. */
  function place(): void {
    const origin = layer?.getBoundingClientRect();
    const rects = retained?.map(rect => ({ ...rect, x: rect.x + (origin?.left ?? 0), y: rect.y + (origin?.top ?? 0) }));
    const size = surface?.getBoundingClientRect() ?? { width: 320, height: 40 };
    const placed = rects ? placeEditorUIContextCard({ rects, boundary: boundary(), surface: size }) : undefined;
    const next = placed && origin ? { left: placed.left - origin.left, top: placed.top - origin.top } : placed;
    if (next?.left === previous?.left && next?.top === previous?.top) return;
    previous = next;
    visible = !!next;
    change(next);
  }

  /** Capture fragments relative to the document layer before the next scroll. */
  function refresh(): void {
    const rects = props.resolveAnchor(), origin = layer?.getBoundingClientRect();
    // DOMRect exposes dimensions through prototype getters, so spreading it loses the visible extent.
    retained = rects?.map(({ x, y, width, height }) => ({
      x: x - (origin?.left ?? 0), y: y - (origin?.top ?? 0), width, height,
    })) ?? null;
    place();
  }

  /** @param event - Scroll notification identifying the physical ancestor of the overlay. */
  function scroll(event: Event): void {
    const host = layer;
    if (!host) { refresh(); return; }
    if (event.target !== props.root.ownerDocument && !(event.target instanceof view.Element && event.target.contains(host))) return;
    if (frame !== undefined) return;
    frame = view.requestAnimationFrame(() => { frame = undefined; place(); });
  }

  /** @param event - Key press anywhere in the document. Esc closes the card before the editor sees it. */
  function keydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !visible) return;
    event.preventDefault(); event.stopImmediatePropagation();
    dismiss();
  }

  /** @param event - Pointer press anywhere in the document. Presses outside the card and its editor close it. */
  function pointerdown(event: PointerEvent): void {
    const target = event.target as Node | null;
    if (!visible || !target || surface?.contains(target) || props.keepOpenWithin?.()?.contains(target)) return;
    dismiss();
  }

  const observer = view.ResizeObserver && new view.ResizeObserver(entries =>
    entries.some(entry => entry.target === viewport) ? refresh() : place());
  if (viewport) observer?.observe(viewport);
  document.addEventListener("scroll", scroll, { capture: true, passive: true });
  document.addEventListener("keydown", keydown, true);
  document.addEventListener("pointerdown", pointerdown, true);
  view.addEventListener("resize", refresh);
  refresh();
  return {
    /** @param element Measured root or null when the target left the scrollport. */
    attach(element: HTMLElement | null | undefined) {
      if (surface) observer?.unobserve(surface);
      surface = element ?? undefined;
      if (surface) { observer?.observe(surface); place(); }
    },
    /** Release document listeners and queued geometry before editor replacement. */
    destroy() {
      observer?.disconnect();
      if (frame !== undefined) view.cancelAnimationFrame(frame);
      document.removeEventListener("scroll", scroll, true);
      document.removeEventListener("keydown", keydown, true);
      document.removeEventListener("pointerdown", pointerdown, true);
      view.removeEventListener("resize", refresh);
    }
  };
}
