import type { Editor } from "@quirekit/core";
import type { EditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/controls";
import type { InlineContentRequest } from "./types";

/** @param editor - Mounted owner. @param source - Original date atom. @returns Exact atom bounds on opening and resize. */
export function measureInlineDate(editor: Editor, source: InlineContentRequest): EditorUIAnchoredOverlayAnchor | null {
  if (!editor.mountedView || source.position === undefined || editor.state.doc !== source.doc) return null;
  const node = editor.view.nodeDOM?.(source.position);
  if (!(node instanceof Element)) return null;
  const rect = node.getBoundingClientRect();
  return { x: rect.left, y: rect.top, rects: [{ x: rect.left, y: rect.top, width: rect.width, height: rect.height }] };
}

/** @param anchor - Client-space date bounds. @returns The inert anchor size shared by popover adapters. */
export function inlineDateAnchorStyle(anchor: EditorUIAnchoredOverlayAnchor | null) {
  const box = anchor?.rects?.[0];
  return { display:"block", pointerEvents:"none", width:`${box?.width ?? 0}px`, height:`${box?.height ?? 0}px` } as const;
}

/**
 * @param editor - Document owner.
 * @param source - Immutable insertion range and atom identity.
 * @param surface - Live calendar after the framework portal is attached.
 * @param publish - Called on opening and coalesced size changes, never on scroll.
 * @param dismiss - Revokes a stale surface without moving focus away from an outside action.
 * @returns Release both the view and calendar listeners.
 */
export function bindInlineCalendar(editor: Editor, source: InlineContentRequest, surface: () => HTMLElement | null | undefined,
  publish: (anchor: EditorUIAnchoredOverlayAnchor | null) => void, dismiss: () => void): () => void {
  const window = editor.view.dom.ownerDocument.defaultView;
  let current = true;
  let frame = 0;
  let geometryFrame = 0;
  publish(measureInlineDate(editor, source));
  /** Reprojects the single resident atom after reflow; scroll stays in document coordinates. */
  function resized(): void {
    if (!window || geometryFrame) return;
    geometryFrame = window.requestAnimationFrame(() => { geometryFrame = 0; publish(measureInlineDate(editor, source)); });
  }
  const observer = window?.ResizeObserver ? new window.ResizeObserver(resized) : null;
  observer?.observe(editor.view.dom);
  window?.addEventListener("resize", resized);
  /** Revokes an obsolete target without scanning or serializing the document. */
  function changed(): void { if (!editor.isEditable || editor.state.doc !== source.doc) dismiss(); }
  /** Mount loss ends the geometry lease. */
  function unmount(): void { dismiss(); }
  editor.on("transaction", changed); editor.on("unmount", unmount);
  // Let the triggering editor command finish restoring input before the calendar takes focus.
  queueMicrotask(() => {
    if (!current || !window) return;
    frame = window.requestAnimationFrame(() => {
      surface()?.querySelector<HTMLElement>('[role="grid"] [tabindex="0"]')?.focus({ preventScroll: true });
    });
  });
  return () => {
    current = false; window?.cancelAnimationFrame(frame); window?.cancelAnimationFrame(geometryFrame);
    observer?.disconnect(); window?.removeEventListener("resize", resized);
    editor.off("transaction", changed); editor.off("unmount", unmount);
  };
}
