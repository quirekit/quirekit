import { EditorView } from "@quirekit/cm-view";
import type { MsfeEditor } from "@quirekit/msfe-core";

/**
 * Reveal a mounted caret only while a mobile task actually covers it.
 * @param owner - Active Markdown source.
 * @param shell - Public panel element.
 * @param element - Product root for temporary document-tail space.
 * @param documentLayout - Only the full document layout owns page-wide clearance.
 * @returns Viewport update and cleanup hooks when mounted.
 */
export function bindMobileTask(owner: MsfeEditor, shell: HTMLElement | null, element: HTMLElement | null, documentLayout: boolean) {
  const win = shell?.ownerDocument.defaultView;
  if (!shell || !win) return;
  const lifetime = owner.documentScope;
  let frame = 0;
  /** Read one client-space task box and one visible native endpoint.
   * Range heads outside the viewport never force a jump to the document end. */
  function measure(): void {
    frame = 0;
    const view = EditorView.findFromDOM(owner.element), head = owner.state.selection.main.head;
    if (owner.documentScope !== lifetime || owner.mode === "locked" || owner.state.readOnly || !shell!.isConnected
      || !shell!.ownerDocument.hasFocus() || !view || view.composing || !view.visibleRanges.some(range => head >= range.from && head <= range.to)) return;
    const bounds = shell!.getBoundingClientRect(), caret = view.coordsAtPos(head);
    // Scroll margins describe obstruction, but cannot create room at document
    // end. Extend only this product's existing tail, then let native scroll own
    // the correction; identical geometry performs no repeated style write.
    if (documentLayout && element && bounds.height > 0) {
      const space = `${Math.max(0, win!.innerHeight - bounds.top) + 12}px`;
      if (element.style.getPropertyValue("--md-editor-task-height") !== space) element.style.setProperty("--md-editor-task-height", space);
    }
    if (caret && bounds.height > 0 && bounds.top < caret.bottom + 12 && bounds.bottom > caret.top
      && bounds.left < caret.right + 1 && bounds.right > caret.left) owner.scrollTo(head);
  }
  /** Coalesces actual task/selection changes; hidden source transactions have no listener. */
  function schedule(): void { if (!frame) frame = win!.requestAnimationFrame(measure); }
  /** @param event - Only the shell's own enter/resize transition can remeasure its box. */
  function settled(event: Event): void { if (event.target === shell) schedule(); }
  const observer = new win.ResizeObserver(schedule); observer.observe(shell);
  shell.addEventListener("transitionend", settled); shell.addEventListener("animationend", settled);
  schedule();
  /** Release layout work and any reserved scrollable tail. */
  function dispose(): void {
    observer.disconnect();
    if (frame) win!.cancelAnimationFrame(frame);
    element?.style.removeProperty("--md-editor-task-height");
    shell!.removeEventListener("transitionend", settled);
    shell!.removeEventListener("animationend", settled);
  }
  return { schedule, dispose };
}
