import { getMarkRange, posToDOMRect, type Editor } from "@quirekit/core";
import { normalizeLinkHref } from "@quirekit/extension-link";
import type { EditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/controls";
import { captureBlockLink, isBlockLinkCurrent } from "./commands";
import type { BlockLinkTarget } from "./types";
import { observePastedWebLink } from "./paste";

/**
 * @param editor - Canonical document.
 * @param edit - Whether editing permission is required.
 * @returns A frozen task source after expanding a caret to the complete link.
 */
export function selectBlockLink(editor: Editor, edit = true): BlockLinkTarget | null {
  if (edit && !editor.isEditable) return null;
  const source = captureBlockLink(editor);
  if (!source?.range) return source;
  editor.commands.setTextSelection(source.range);
  return captureBlockLink(editor);
}

/**
 * @param editor - Mounted document.
 * @param target - Retained semantic source.
 * @returns Client-space geometry on opening or resizing, never on scroll.
 */
export function measureBlockLink(editor: Editor, target: BlockLinkTarget | null): EditorUIAnchoredOverlayAnchor | null {
  if (!target || !editor.mountedView) return null;
  const { from, to } = target.range ?? target.selection;
  const rect = posToDOMRect(editor.view, from, to);
  return { x: rect.left + rect.width / 2, y: rect.bottom, rects: [{ x: rect.left, y: rect.top, width: rect.width, height: rect.height }] };
}

/**
 * @param editor - Document session excluding nested products.
 * @param root - Mounted content subtree, excluding the ribbon.
 * @param open - Open a read card or an editable form.
 * @returns Cleanup for the delegated gestures and one pending paste.
 */
export function bindBlockLinkActivation(editor: Editor, root: HTMLElement, open: (edit: boolean) => void): () => void {
  const view = root.ownerDocument.defaultView;
  let press: { x: number; y: number; id: number; started: number; link: HTMLAnchorElement } | null = null;
  let frame: number | undefined;
  let handledTouch: HTMLAnchorElement | null = null;
  let clicked: HTMLAnchorElement | null = null;
  /** @param event - Root pointer press used only to distinguish clicks from completed drags. */
  function down(event: PointerEvent): void {
    cancel();
    const element = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    press = element && event.button === 0 ? { x: event.clientX, y: event.clientY, id: event.pointerId, started: event.timeStamp, link: element } : null;
  }
  /** @param event - Completed gesture; View retains exclusive selection ownership until the native click. */
  function up(event: PointerEvent): void {
    const source = press; press = null;
    if (!source || source.id !== event.pointerId || Math.hypot(event.clientX - source.x, event.clientY - source.y) > 4) return;
    // Pointer capture retargets the browser click to the View surface. Retain only
    // the pressed anchor; the following click supplies the true multi-click count.
    if (event.pointerType === "touch" && event.timeStamp - source.started > 450) return;
    clicked = source.link;
    // Touch selection can consume the compatibility click. Allow the view to finish
    // the gesture, then handle a short tap only if no native click already claimed it.
    if (event.pointerType === "touch") frame = view?.requestAnimationFrame(() => {
      frame = undefined;
      if (clicked !== source.link) return;
      handledTouch = clicked;
      clicked = null;
      activate(source.link, event);
    });
  }
  /** Releases a cancelled gesture without opening a task. */
  function cancel(): void {
    if (frame !== undefined) view?.cancelAnimationFrame(frame);
    frame = undefined; press = null; clicked = null; handledTouch = null;
  }
  /** @param element - Pressed or keyboard-activated link. @param event - Completed activation. */
  function activate(element: HTMLAnchorElement, event: MouseEvent): void {
    if (!root.contains(element) || !editor.mountedView || event.button !== 0) return;
    const href = normalizeLinkHref(element.getAttribute("href"));
    const type = editor.state.schema.marks.link;
    if (!href || !type) return;
    const box = event.type === "click" && event.detail === 0 ? element.getClientRects()[0] : null;
    const hit = editor.view.posAtCoords({ left: box ? box.left + 1 : event.clientX, top: box ? (box.top + box.bottom) / 2 : event.clientY });
    if (!hit) return;
    const position = editor.state.doc.resolve(hit.pos);
    const owner = position.depth ? editor.view.nodeDOM?.(position.before()) : null;
    if (!owner?.contains(element)) return;
    const range = getMarkRange(position, type, { href })
      ?? getMarkRange(editor.state.doc.resolve(Math.max(0, hit.pos - 1)), type, { href });
    if (!range) return;
    // The mapped mark is authoritative: links inside an embedded editor have no
    // matching outer-document occurrence and keep their own event ownership.
    event.preventDefault();
    if (event.metaKey || event.ctrlKey) { root.ownerDocument.defaultView?.open(href, "_blank", "noopener,noreferrer"); return; }
    if (event.shiftKey || event.altKey || event.detail > 1) return;
    editor.commands.setTextSelection(range); open(false);
  }
  /** @param event - Keyboard activation or native navigation following a captured pointer. */
  function click(event: MouseEvent): void {
    if (handledTouch && event.detail && handledTouch.contains(event.target as Node)) {
      event.preventDefault(); handledTouch = null; return;
    }
    const element = event.detail === 0 && event.target instanceof Element
      ? event.target.closest<HTMLAnchorElement>("a[href]") : clicked;
    clicked = null;
    if (element) activate(element, event);
  }
  /** @param event - Keyboard task entry from the canonical editor only. */
  function shortcut(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k"
      || !editor.isEditable || !editor.view.hasFocus() || !editor.state.schema.marks.link) return;
    event.preventDefault(); event.stopPropagation(); open(true);
  }
  const release = observePastedWebLink(editor, root, () => open(false));
  root.addEventListener("pointerdown", down, true); root.addEventListener("click", click); root.addEventListener("keydown", shortcut);
  root.ownerDocument.addEventListener("pointerup", up); root.ownerDocument.addEventListener("pointercancel", cancel);
  return () => {
    cancel(); release();
    root.removeEventListener("pointerdown", down, true); root.removeEventListener("click", click); root.removeEventListener("keydown", shortcut);
    root.ownerDocument.removeEventListener("pointerup", up); root.ownerDocument.removeEventListener("pointercancel", cancel);
  };
}

/**
 * @param editor - Session owning the link mark and editing permission.
 * @param root - Canonical document content.
 * @param target - Exact snapshot revoked by changes of document or selection.
 * @param surface - Current popup, or omitted when a modal sheet owns dismissal.
 * @param close - Dismiss the task and optionally hand focus back.
 * @returns Cleanup for this particular task only.
 */
export function observeBlockLinkTarget(editor: Editor, root: HTMLElement, target: BlockLinkTarget,
  surface: (() => HTMLElement | null | undefined) | undefined, close: (focus?: boolean) => void): () => void {
  /** Revokes stale targets using reference identity and the bounded current selection. */
  function changed(): void { if (!isBlockLinkCurrent(editor, target)) close(); }
  /** @param event - Outside pointer transfers ownership without restoring the old caret. */
  function outside(event: PointerEvent): void { if (!surface?.()?.contains(event.target as Node)) close(); }
  /** @param event - Escape returns to the canonical selection; IME Escape remains native. */
  function escape(event: KeyboardEvent): void {
    if (event.key === "Escape" && !event.isComposing && !event.defaultPrevented) { event.preventDefault(); close(true); }
  }
  /** @param event - Keyboard focus leaving the card or document dismisses the task. */
  function focus(event: FocusEvent): void {
    if (!surface?.()?.contains(event.target as Node) && !root.contains(event.target as Node)) close();
  }
  editor.on("transaction", changed); editor.on("update", changed);
  if (surface) {
    root.ownerDocument.addEventListener("pointerdown", outside, true);
    root.ownerDocument.addEventListener("keydown", escape);
    root.ownerDocument.addEventListener("focusin", focus);
  }
  return () => {
    editor.off("transaction", changed); editor.off("update", changed);
    root.ownerDocument.removeEventListener("pointerdown", outside, true);
    root.ownerDocument.removeEventListener("keydown", escape);
    root.ownerDocument.removeEventListener("focusin", focus);
  };
}
