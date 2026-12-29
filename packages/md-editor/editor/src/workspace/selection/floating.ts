import { EditorView } from "@quirekit/cm-view";
import { sourceInputHasFocus, readSourcePresentation, type MsfeEditor } from "@quirekit/msfe-core";
import { mdScrollportBounds } from "../../vue/overlays/scrollport";
import type { MdFloatingAnchor, MdSelectionLayer } from "./types";

/**
 * Measure only mounted endpoints after pointer release. The document owns scrolling, so
 * dragging and scrolling do not re-project the selection or force the host to re-render.
 * @param editor - Active native source owner.
 * @param host - Local document layer and task policy.
 * @returns Policy synchronization and teardown for this editor.
 */
export function bindFloatingSelection(editor: MsfeEditor, host: MdSelectionLayer) {
  const element = editor.element, doc = element.ownerDocument, win = doc.defaultView!;
  let frame = 0, pressing = false, dismissed = false, displayed = false;
  /** @param anchor - Accepted endpoints or a dismissal. */
  function report(anchor: MdFloatingAnchor | null): void {
    if (!displayed && !anchor) return;
    // The toolbar is a sibling of the editor. Listen only while visible so an inactive
    // editor cannot claim Escape from another editor or a different application region.
    if (!displayed && anchor) doc.addEventListener("keydown", keydown, true);
    if (!anchor) doc.removeEventListener("keydown", keydown, true);
    displayed = !!anchor;
    host.publish(anchor);
  }
  /** Center above the selected range's mounted endpoints; no text or syntax scan. */
  function measure(): void {
    frame = 0;
    const view = EditorView.findFromDOM(element), range = editor.state.selection.main;
    const focused = !!view && (sourceInputHasFocus(view) || host.expanded() || !!host.surface()?.contains(doc.activeElement));
    const readOnly = editor.state.readOnly || editor.mode === "locked";
    if (!host.enabled() || !view || range.empty || pressing || dismissed || !focused || readOnly && !host.commentable() || view.composing || readSourcePresentation(view.state).composing) {
      if (!host.expanded()) report(null);
      return;
    }
    const visible = (pos: number): boolean => view.visibleRanges.some(value => pos >= value.from && pos <= value.to);
    const start = visible(range.from) ? view.coordsAtPos(range.from, 1) : null, end = visible(range.to) ? view.coordsAtPos(range.to, -1) : null;
    const rects = [start, end].filter(rect => !!rect);
    if (!rects.length) { report(null); return; }
    const origin = host.layer()?.getBoundingClientRect();
    if (!origin) { report(null); return; }
    const top = Math.min(...rects.map(rect => rect.top)), bottom = Math.max(...rects.map(rect => rect.bottom));
    const sameLine = start && end && Math.abs(start.top - end.top) < 4;
    const left = sameLine ? (start.left + end.right) / 2 : (start ?? end)!.left;
    report({ center: left - origin.left, top: top - origin.top, bottom: bottom - origin.top, layerWidth: origin.width,
      clearTop: mdScrollportBounds(element).top + host.stickyTop() - origin.top });
  }
  /** Coalesce selection, focus and size work into one frame; scrolling needs none. */
  function schedule(): void { if (!frame) frame = win.requestAnimationFrame(measure); }
  /** Hide while a pointer is still shaping the selection. */
  function press(): void { pressing = true; dismissed = false; if (!host.expanded()) report(null); }
  /** Show the settled selection after release. */
  function release(): void { if (!pressing) return; pressing = false; schedule(); }
  /** @param event - Escape hides the toolbar until the selection changes. */
  function keydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !displayed || host.expanded() || event.defaultPrevented || event.isComposing) return;
    const target = event.composedPath()[0];
    if (!(target instanceof win.Node)) return;
    const inToolbar = host.surface()?.contains(target);
    if (!inToolbar && !element.contains(target)) return;
    dismissed = true;
    report(null);
    if (inToolbar) {
      event.preventDefault();
      editor.focus();
    }
  }
  element.addEventListener("pointerdown", press, { capture: true });
  doc.addEventListener("pointerup", release); doc.addEventListener("pointercancel", release);
  element.addEventListener("focusin", schedule); element.addEventListener("focusout", schedule);
  // Layer-local geometry is invariant under scrolling; it changes when the content reflows
  // (an image loads, a block edits) or the window resizes.
  const resize = win.ResizeObserver ? new win.ResizeObserver(schedule) : null, content = EditorView.findFromDOM(element)?.contentDOM;
  if (content) resize?.observe(content);
  win.addEventListener("resize", schedule);
  const stop = editor.subscribeState({
    select: state => state.selection,
    change: () => { dismissed = false; schedule(); },
  });
  /** A new task must release the older overlay before its own layer acquires focus. */
  function synchronize(): void {
    if (!host.enabled()) report(null);
    else schedule();
  }
  synchronize();
  /** Remove only this editor's subscriptions and any pending measurement. */
  function dispose(): void {
    stop(); if (frame) win.cancelAnimationFrame(frame);
    element.removeEventListener("pointerdown", press, true);
    doc.removeEventListener("pointerup", release); doc.removeEventListener("pointercancel", release);
    doc.removeEventListener("keydown", keydown, true);
    element.removeEventListener("focusin", schedule); element.removeEventListener("focusout", schedule);
    resize?.disconnect(); win.removeEventListener("resize", schedule);
  }
  return { synchronize, dispose };
}
