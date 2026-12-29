import type { Editor, QuireMountedTableChromeModel } from "@quirekit/core";
import { projectEditorUITableChromeModelToScrollSpace, translateEditorUITableChromeModel } from "@quirekit/editor-ui/controls";
import { captureTableTarget, sameBlockTableRange } from "../ui/actions";
import { measureBlockTable } from "./geometry";
import type { BlockTableTarget, BlockTableContext } from "../ui/types";
import { createTableHover } from "./hover";

/** @param editor - Mounted session. @returns Closest standard scroll owner or the custom host. */
export function blockTableViewport(editor: Editor) {
  const dom = editor.mountedView?.dom;
  return dom?.closest<HTMLElement>(".qk-block-editor__scrollport, .qk-editor-workspace__viewport") ?? dom?.parentElement;
}

/**
 * @param editor - Canonical session.
 * @param viewport - Positioned scroll owner.
 * @param changed - Visible target or projected geometry changed.
 * @returns Single-viewport subscription release.
 */
export function bindBlockTableContext(editor: Editor, viewport: HTMLElement, changed: (context: BlockTableContext) => void) {
  let target: BlockTableTarget | null = null;
  let model: QuireMountedTableChromeModel | null = null, scrollModel: QuireMountedTableChromeModel | null = null;
  let identity = 0, selectionOwned = false;
  let placement: BlockTableContext["placement"] = "top-start";
  /** Keeps the captured table and the corresponding projection together. */
  function publish() { changed({target,model:scrollModel ? model : null,scrollModel,identity,selectionOwned,placement}); }
  let frame: number | undefined, observer: ResizeObserver | undefined, measuredElement: Element | null = null;
  let scrollLeft = 0, scrollTop = 0, needsMeasure = true;
  let remainingProjectionRetries = 0;
  let selectionMode: unknown;
  const hover = createTableHover(editor, () => viewport, () => model, sync);
  /** Projects cached client rectangles into the exact scroll owner. */
  function project(): void {
    frame = undefined;
    const host = viewport, current = target;
    if (!host || !current) { model = scrollModel = null; hover.refresh(); return; }
    const refreshElement = needsMeasure;
    if (needsMeasure) {
      model = measureBlockTable(editor, current); needsMeasure = !model;
      // Transactions precede the retained HTML write. A structural undo can keep
      // the same outer dimensions, so ResizeObserver alone cannot signal readiness.
      if (!model && remainingProjectionRetries-- > 0) schedule();
    }
    else if (model && (scrollTop !== host.scrollTop || scrollLeft !== host.scrollLeft)) {
      model = translateEditorUITableChromeModel(model, scrollLeft - host.scrollLeft, scrollTop - host.scrollTop);
    }
    scrollLeft = host.scrollLeft; scrollTop = host.scrollTop;
    const clip = host.getBoundingClientRect();
    // A first-block table can start just below the document toolbar. A browser
    // viewport boundary alone would let the popup cover the undo/redo buttons.
    const rect = model?.fragments[0]?.tableRect;
    placement = rect && rect.top - clip.top < 56 && clip.bottom - rect.bottom >= 56 ? "bottom-start" : "top-start";
    // Keep the source projection for scroll deltas. Discard the UI projection
    // outside the clip so a portalled popup cannot stick to an unrelated block.
    const visible = rect && rect.bottom > clip.top && rect.top < clip.bottom && rect.left < clip.right && rect.right > clip.left;
    scrollModel = model && visible ? projectEditorUITableChromeModelToScrollSpace(model, clip, scrollLeft, scrollTop, host.clientLeft, host.clientTop) : null;
    const element = refreshElement ? editor.view.nodeDOM?.(current.tablePos) : measuredElement;
    if (element instanceof Element && element !== measuredElement) { observer?.disconnect(); measuredElement = element; observer?.observe(element); }
    hover.refresh(); publish();
  }
  /** Coalesces changes after the retained HTML tree updates. */
  function schedule(): void { if (frame === undefined) frame = requestAnimationFrame(project); }
  /** Re-measures only the active table after document or layout changes. */
  function invalidate(): void { needsMeasure = true; remainingProjectionRetries = 2; identity++; schedule(); }
  /** Updates semantic state without measuring on ordinary caret movement. */
  function sync(): void {
    const selected = editor.isEditable ? captureTableTarget(editor) : null;
    const owned = selected !== null;
    const next = selected ?? hover.current, old = target;
    const selection = editor.state.pm.selection, mode = "mode" in selection ? selection.mode : undefined;
    if (next?.doc !== old?.doc || next?.tablePos !== old?.tablePos) invalidate();
    const changed = selectionOwned !== owned || mode !== selectionMode || next?.doc !== old?.doc
      || (next && old && !sameBlockTableRange(old,next));
    if (changed) target = next;
    selectionOwned = owned;
    selectionMode = mode;
    if (!next) { model = scrollModel = null; observer?.disconnect(); measuredElement = null; }
    else if (!model) schedule();
    if (changed && (!next || !needsMeasure)) publish();
  }
  /** @param event - Captured release must finish the table command before hover is re-hit. */
  function release(event: PointerEvent): void { if (hover.release(event)) schedule(); }
  /** @param event - Context request preserves an existing matrix selection. */
  function context(event: MouseEvent): void {
    if (!editor.isEditable || !(event.target instanceof Element) || !event.target.closest("td, th")) return;
    const hit = editor.view.posAtCoords({ left: event.clientX, top: event.clientY });
    if (!hit) return;
    const selected = captureTableTarget(editor), clicked = captureTableTarget(editor, hit.pos);
    const inside = selected && clicked && selected.tablePos === clicked.tablePos
      && clicked.rect.startRow >= selected.rect.startRow && clicked.rect.startRow < selected.rect.startRow + selected.rect.rowSpan
      && clicked.rect.startColumn >= selected.rect.startColumn && clicked.rect.startColumn < selected.rect.startColumn + selected.rect.columnSpan;
    event.preventDefault(); if (!inside) editor.commands.setTextSelection(hit.pos); sync();
  }
  /** Native scrolling composites positioned controls and revokes any old captured gesture. */
  function scroll(): void { identity++; schedule(); }

  observer = new ResizeObserver(invalidate);
  editor.on("transaction", sync); editor.on("update", sync);
  viewport.addEventListener("scroll", scroll, { passive: true }); viewport.addEventListener("contextmenu", context);
  viewport.addEventListener("pointermove", hover.move, { passive: true, capture: true });
  viewport.addEventListener("pointerleave", hover.leave, { passive: true });
  viewport.ownerDocument.addEventListener("pointerup", release, true);
  viewport.ownerDocument.addEventListener("pointercancel", release, true);
  viewport.ownerDocument.defaultView?.addEventListener("resize", invalidate); sync();
  return () => {
    editor.off("transaction", sync); editor.off("update", sync); observer?.disconnect();
    viewport.removeEventListener("scroll", scroll); viewport.removeEventListener("contextmenu", context);
    viewport.removeEventListener("pointermove", hover.move, true);
    viewport.removeEventListener("pointerleave", hover.leave);
    viewport.ownerDocument.removeEventListener("pointerup", release, true);
    viewport.ownerDocument.removeEventListener("pointercancel", release, true);
    viewport.ownerDocument.defaultView?.removeEventListener("resize", invalidate);
    if (frame !== undefined) cancelAnimationFrame(frame);
  };
}
