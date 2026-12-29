import { EditorView } from "@quirekit/cm-view";
import { EditorSelection } from "@quirekit/cm-state";
import { projectMdLayerRect } from "./geometry";
import { mdObjectFrame, mdObjectSelector, resolveMdObject } from "./resolve";
import type { MdObjectHit, MdObjectRect, MdObjectSelection, MdObjectSelectionOptions, MdObjectSelectionState } from "./types";

/**
 * Retains object focus separately, handing source selection back only on explicit navigation.
 * @param options - Mounted editor, overlay and publication callbacks.
 * @returns Reactive state and an explicit release.
 */
export function bindMdObjectSelection(options: MdObjectSelectionOptions): MdObjectSelectionState {
  const { editor } = options;
  let selected: MdObjectSelection | null = null, rect: MdObjectRect | null = null;
  let disposed = false;

  /** @param focusEditor - Return focus to the document. */
  function clear(focusEditor = false): void {
    const current = selected;
    if (!current) return;
    selected = null; rect = null;
    current.anchor.release();
    element.removeAttribute("data-md-object-selected");
    if (observed) resize?.unobserve(observed);
    observed = null;
    if (!disposed) options.changed();
    if (focusEditor) editor.focus();
  }

  /** @param side - Source side requested by the arrow key. @returns Whether focus returned to the source editor. */
  function moveCaret(side: -1 | 1): boolean {
    const current = selected, range = current?.anchor.getRange();
    const view = EditorView.findFromDOM(editor.element);
    if (!current || !range || !view || view.composing) return false;
    let cursor = EditorSelection.cursor(side < 0 ? range.from : range.to, side);
    // Inline images retain insertion slots on both sides. Block previews must
    // cross their hidden shell using the same native navigation as the text.
    if (current.kind !== "image") cursor = view.moveByChar(cursor, side > 0);
    clear();
    editor.setSelection(EditorSelection.create([cursor]));
    editor.focus(); editor.scrollTo(cursor.head);
    return true;
  }

  const element = editor.element, doc = element.ownerDocument, win = doc.defaultView!;
  let frame = 0;
  let observed: HTMLElement | null = null;
  const resize = win.ResizeObserver ? new win.ResizeObserver(() => schedule()) : null;
  const content = EditorView.findFromDOM(element)?.contentDOM;
  if (content) resize?.observe(content);

  /** @param target - Event target. @returns Whether it belongs to the selected object or its overlays. */
  function owned(target: EventTarget | null): boolean {
    const node = target as Node | null, overlay = options.overlay();
    const bar = node instanceof win.Element ? node.closest("[data-md-object-actions]") : node?.parentElement?.closest("[data-md-object-actions]");
    return !!node && (!!selected?.element.contains(node) || !!overlay?.contains(node) || !!bar);
  }
  /** @param view - Mounted view. @returns The current component root, found again after a widget remount. */
  function mounted(view: EditorView): HTMLElement | null {
    const current = selected, range = current?.anchor.getRange();
    if (!current || !range) return null;
    if (current.element.isConnected) return current.element;
    for (const candidate of view.contentDOM.querySelectorAll<HTMLElement>(mdObjectSelector)) {
      if (resolveMdObject(view, editor, candidate)?.range.from === range.from) return current.element = candidate;
    }
    return null;
  }
  // Layer-local geometry is invariant under scrolling, so only selection, source edits and
  // size changes re-measure; the browser moves the ring and bar with the document.
  function measure(): void {
    frame = 0;
    if (!selected || disposed) return;
    const view = EditorView.findFromDOM(element), mountedRoot = view && mounted(view), root = mountedRoot ? mdObjectFrame(mountedRoot) : null;
    if (root !== observed) { if (observed) resize?.unobserve(observed); observed = root ?? null; if (root) resize?.observe(root); }
    const box = root?.getBoundingClientRect();
    rect = box && box.width > 0 ? projectMdLayerRect(options.layer(), box) : null;
    options.changed();
  }
  /** Recompute at most one frame while a source object owns focus. */
  function schedule(): void { if (selected && !frame && !disposed) frame = win.requestAnimationFrame(measure); }

  /** @param event - Primary press inside the editor: select an object or release the current one. */
  function press(event: PointerEvent): void {
    if (event.button !== 0) return;
    const root = (event.target as Element | null)?.closest<HTMLElement>(mdObjectSelector);
    // Embedded data controls own pointer focus, selection, drag and native input.
    // Only an explicit press on their outer frame selects the whole source object.
    if (root?.dataset.qkDataView === "inline" && event.target !== root) { clear(); return; }
    const view = EditorView.findFromDOM(element);
    const hit = root && view ? resolveMdObject(view, editor, root) : null;
    if (!hit) { clear(); return; }
    // Read-only images have no actions to offer; a click opens the shared gallery directly.
    if (hit.kind === "image" && (editor.state.readOnly || editor.mode === "locked")) { clear(); options.preview(root!, hit.range); return; }
    if (selected?.element === root) return;
    select(root!, hit);
    if (!root!.hasAttribute("tabindex")) root!.tabIndex = -1;
    // The following mousedown is held below, so native focus does not move and keys reach the object at once.
    root!.focus({ preventScroll: true });
  }
  /** @param root - Object root taking the selection. @param hit - Its resolved kind and source. */
  function select(root: HTMLElement, hit: MdObjectHit): void {
    clear();
    selected = { kind: hit.kind, anchor: editor.captureAnchor(hit.range), element: root };
    element.toggleAttribute("data-md-object-selected", true);
    schedule();
  }
  /** @param event - Mouse press inside a selected object; block previews let CM handle their output, which would move focus to the text. */
  function hold(event: MouseEvent): void {
    if (selected?.element.dataset.qkDataView === "inline" && event.target !== selected.element) return;
    if (event.button === 0 && selected?.element.contains(event.target as Node)) { event.preventDefault(); event.stopPropagation(); }
  }
  /** @param event - Press outside the editor; overlays keep the selection. */
  function outside(event: PointerEvent): void { if (!element.contains(event.target as Node) && !owned(event.target)) clear(); }
  /** @param event - Focus moving elsewhere, such as Tab into the text. */
  function focus(event: FocusEvent): void {
    const target = event.target as HTMLElement | null;
    // Focus returned to an object, such as by a closing dialog, selects it again so its ring shows.
    if (target?.matches?.(mdObjectSelector) && element.contains(target) && selected?.element !== target && !editor.state.readOnly && editor.mode !== "locked") {
      const view = EditorView.findFromDOM(element), hit = view ? resolveMdObject(view, editor, target) : null;
      if (hit) { select(target, hit); return; }
    }
    if (selected && !owned(event.target)) clear();
  }
  /** @param event - Keys pressed while the object holds focus. */
  function key(event: KeyboardEvent): void {
    if (selected?.element.dataset.qkDataView === "inline" && event.target !== selected.element) return;
    if (selected?.element.contains(event.target as Node)) options.keydown(event);
  }
  /** @param event - Double-click; diagrams keep their own editing activation. */
  function double(event: MouseEvent): void {
    if (selected?.kind === "image" && selected.element.contains(event.target as Node)) { event.preventDefault(); options.activate(); }
  }

  element.addEventListener("pointerdown", press, true);
  element.addEventListener("mousedown", hold, true);
  element.addEventListener("dblclick", double);
  doc.addEventListener("pointerdown", outside, true);
  doc.addEventListener("focusin", focus);
  element.addEventListener("keydown", key, true);
  win.addEventListener("resize", schedule);
  const unsubscribe = editor.subscribeState({ select: state => state.doc, change: () => {
    if (selected && !selected.anchor.getRange()) clear();
    else schedule();
  } });
  /** Stop subscriptions before releasing focus to avoid a final render during unmount. */
  function destroy(): void {
    disposed = true;
    unsubscribe(); clear();
    if (frame) win.cancelAnimationFrame(frame);
    element.removeEventListener("pointerdown", press, true);
    element.removeEventListener("mousedown", hold, true);
    element.removeEventListener("dblclick", double);
    doc.removeEventListener("pointerdown", outside, true);
    doc.removeEventListener("focusin", focus);
    element.removeEventListener("keydown", key, true);
    resize?.disconnect();
    win.removeEventListener("resize", schedule);
  }
  return { get selected() { return selected; }, get rect() { return rect; }, clear, moveCaret, destroy };
}
