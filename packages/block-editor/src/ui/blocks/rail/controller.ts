import type { Editor } from "@quirekit/core";
import { queryEditorBlockOccurrences, resolveEditorBlockHover, startEditorBlockDrag, type EditorBlockOccurrence } from "@quirekit/editor-ui";
import { captureBlockTarget } from "../actions";
import { blockRailAnchor, fitBlockRail, inBlockRailCorridor, sameBlockOccurrence } from "./geometry";
import type { BlockRailState } from "./types";
import { captureBlockDragSnapshot } from "../drag/snapshot";

/**
 * @param editor - Mounted document session.
 * @param viewport - Owner of scrolling, clipping and pointer events.
 * @param update - Publish a fresh snapshot only after a visible change.
 * @param suspended - Whether an explicit object task suppresses hover tools.
 * @returns Disposable controls shared by both product renderers.
 */
export function createBlockRail(editor: Editor, viewport: HTMLElement, update: (state: BlockRailState) => void, suspended = () => false) {
  const state: BlockRailState = { hover:null, anchor:null, target:null, menu:null, preview:null, snapshot:null };
  let cancelDrag: (() => void) | null = null, frame: number | undefined;
  let focusFrame: number | undefined;
  let resize: ResizeObserver | undefined;
  const disclosureStyle = viewport.ownerDocument.createElement("style");
  let disclosure: string | undefined;
  let point: { x: number; y: number } | null = null;
  let corridorInvalid = false, tapped = false;
  /** @param next - Source-bound occurrence or dismissal. Updates only owned UI chrome after measurement. */
  function publish(next: EditorBlockOccurrence | null, bounds?: DOMRect): void {
    if (sameBlockOccurrence(state.hover, next)) return;
    const geometry = next ? fitBlockRail(blockRailAnchor(editor, next), bounds ?? viewport.getBoundingClientRect()) : null;
    if (disclosure !== geometry?.disclosure) {
      disclosure = geometry?.disclosure;
      // Transient chrome owns this rule outside the retained document DOM.
      // Writing widget attributes would cross the View's mutation boundary.
      disclosureStyle.textContent = disclosure ? `#${CSS.escape(disclosure)} { opacity: 1; }` : "";
    }
    state.anchor = geometry;
    state.hover = next;
    update({...state});
  }
  /** Publishes one geometry query per pointer frame without editing the selection. */
  function project(): void {
    frame = undefined;
    if (!point || state.menu || state.preview || !editor.isEditable) return;
    if (suspended()) { publish(null); return; }
    const boundary = viewport.getBoundingClientRect();
    const keepCorridor = !corridorInvalid; corridorInvalid = false;
    if (keepCorridor && point.y >= boundary.top && point.y <= boundary.bottom && inBlockRailCorridor(state.anchor, point)) return;
    const next = point.y < boundary.top || point.y > boundary.bottom ? null : resolveEditorBlockHover(editor, point.x, point.y);
    // Measure before publishing reactive chrome; repeated samples within the
    // same occurrence reuse the type and first-line geometry without DOM reads.
    publish(next, boundary);
  }
  /** Coalesces scroll and pointer samples. */
  function schedule(): void { if (frame === undefined) frame = requestAnimationFrame(project); }
  /** @param event - Latest hover sample. */
  function pointer(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    tapped = false;
    if (event.buttons && event.target instanceof Element && event.target.closest(".qk-rich-column-divider")) { leave(); return; }
    if (event.buttons || (event.target instanceof Element && event.target.closest("[data-block-rail]"))) return;
    // The separator owns its complete lane, even beside a paragraph's first
    // line. Retain the previous handle so crossing the lane can still reach it.
    if (event.target instanceof Element && event.target.closest(".qk-rich-column-divider")) return;
    point = { x: event.clientX, y: event.clientY }; schedule();
  }
  /** @param event - Touch devices release pointer capture immediately after a tap, with no stable hover. */
  function tap(event: PointerEvent): void {
    if (event.pointerType !== "touch" || !event.isPrimary || state.preview || state.menu) return;
    if (!(event.target instanceof Element) || event.target.closest("[data-block-rail]")) return;
    if (!editor.mountedView?.dom.contains(event.target) ||
      event.target.closest("button,input,textarea,a,select,table,.qk-rich-column-divider,.qk-block-data-view,[data-qk-block-media]")) {
      leave(); return;
    }
    tapped = true;
    point = { x:event.clientX, y:event.clientY };
    schedule();
  }
  /** @param event - Only persistent pointers leave the document after hover. */
  function exit(event: PointerEvent) { if (event.pointerType !== "touch") leave(); }
  /** Hides idle chrome when leaving the document viewport. */
  function leave(): void { tapped = false; point = null; if (!state.menu && !state.preview) publish(null); }
  /**
   * @param focus - Keyboard/menu activation should return focus to the document.
   * @returns The exact source and occurrence that survived selection.
   */
  function selectSource(focus: boolean) {
    const hover = state.hover;
    const target = hover && captureBlockTarget(editor, hover.block.from);
    if (!hover || !target) return null;
    const selected = focus ? editor.chain().selectBlockRange(target.range).focus().run()
      : editor.commands.selectBlockRange(target.range);
    if (!selected || !editor.mountedView || !editor.isEditable) return null;
    if (state.hover === hover) return { hover, target };
    // Initial selection can normalize a trailing paragraph, synchronously
    // invalidating the old revision. Never retarget a changed source block.
    const current = captureBlockTarget(editor,hover.block.from);
    if (!current || current.blocks.length !== target.blocks.length ||
      current.blocks.some((block,index) => block.node !== target.blocks[index]?.node)) return null;
    const {y,height} = hover.fragment.rect;
    const fresh = queryEditorBlockOccurrences(editor,y+Math.min(8,height/2)).find(
      entry => entry.block.from === hover.block.from && entry.block.node === hover.block.node
    );
    if (!fresh) return null;
    publish(fresh);
    return { hover:fresh, target:current };
  }
  /** @param kind - Contextual actions or the empty-block content picker. */
  function open(kind: "insert" | "block" = "block"): void {
    state.target = kind === "block" ? selectSource(true)?.target ?? null :
      state.hover && captureBlockTarget(editor,state.hover.block.from);
    if (!state.target) return;
    state.menu = kind;
    update({...state});
  }
  /** @param event - Handle press; the mounted View owns capture and autoscroll. */
  function press(event: PointerEvent): void {
    if (event.button || event.isPrimary === false || !state.hover) return;
    event.preventDefault(); event.stopPropagation();
    const selected = selectSource(false);
    if (!selected) return;
    const {target:source,hover} = selected;
    state.target = source;
    cancelDrag = startEditorBlockDrag(editor, viewport, event, source.range, hover,
      value => {
        if (value && !state.snapshot) state.snapshot = captureBlockDragSnapshot(editor, source, viewport, event);
        if (!value) state.snapshot = null;
        if (value && state.snapshot) {
          const bounds = viewport.getBoundingClientRect(), image = state.snapshot;
          state.preview = { ...value,
            x: Math.max(bounds.left + 8, Math.min(value.pointer.x + image.offset.x, bounds.right - image.width - 8)),
            y: Math.max(bounds.top + 8, Math.min(value.pointer.y + image.offset.y, bounds.bottom - image.height - 8)) };
        } else state.preview = value;
        update({...state});
      }, () => open());
  }
  /** Drops stale source leases after document or permission changes. */
  function changed(): void { state.menu = null; state.target = null; publish(null); cancelDrag?.(); cancelDrag = null; schedule(); }
  /** @param event - Keyboard equivalent for pointer-only hover. */
  function key(event: KeyboardEvent): void {
    if (!event.altKey || !event.shiftKey || event.code !== "KeyB" || !editor.view.hasFocus()) return;
    const rect = editor.view.coordsAtPos(editor.state.pm.selection.head);
    publish(resolveEditorBlockHover(editor, rect.left, rect.top));
    if (state.hover) { event.preventDefault(); event.stopPropagation(); open(); }
  }
  /** An open menu retains its exact source; native scrolling moves the shared overlay. */
  function scroll(): void { if (tapped) leave(); else remeasure(); }
  /** A layout pass after the first tap is not a scroll. Reproject its retained point. */
  function remeasure(): void { corridorInvalid = true; if (!state.menu) schedule(); }
  // Portalled menus can outlive pointerleave. Dismissal releases the locked
  // source, so chrome must resume the latest hover or clear with the viewport.
  /** Releases the captured target after the menu closes. */
  function close(): void {
    state.menu = null;
    state.target = null;
    update({...state});
    if (state.preview) return;
    if (point) schedule(); else publish(null);
  }
  /** @param event - Menu keyboard event, including public portalled submenus. */
  function restoreAfterEscape(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
    const view = editor.mountedView;
    // Wait for the menu owner's dismissal; Escape in a child menu must leave
    // focus in its parent, whereas closing the root returns to document input.
    focusFrame = requestAnimationFrame(() => {
      focusFrame = undefined;
      if (!state.menu && !editor.isDestroyed && editor.isEditable && view && editor.mountedView === view) {
        const document = view.dom.ownerDocument;
        if (document.activeElement === document.body || view.hasFocus()) view.focus();
      }
    });
  }
  /** Attaches bounded observers to the retained product viewport only. */
  function mount() {
    viewport.append(disclosureStyle);
    viewport.addEventListener("pointermove", pointer); viewport.addEventListener("pointerleave", exit);
    viewport.addEventListener("pointerup", tap, true); viewport.addEventListener("pointercancel", leave);
    viewport.addEventListener("scroll", scroll, { passive: true }); viewport.addEventListener("keydown", key, true);
    editor.on("update", changed); editor.on("unmount", changed);
    resize = new ResizeObserver(remeasure); resize.observe(viewport); resize.observe(editor.view.dom);
  }
  /** Release geometry and in-flight pointer work before the next session mounts. */
  function destroy() {
    disclosureStyle.remove();
    cancelDrag?.(); if (frame !== undefined) cancelAnimationFrame(frame);
    if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
    viewport.removeEventListener("pointermove", pointer); viewport.removeEventListener("pointerleave", exit);
    viewport.removeEventListener("pointerup", tap, true); viewport.removeEventListener("pointercancel", leave);
    viewport.removeEventListener("scroll", scroll); viewport.removeEventListener("keydown", key, true);
    editor.off("update", changed); editor.off("unmount", changed);
    resize?.disconnect();
  }
  mount();
  return { open, close, press, restoreAfterEscape, destroy };
}
