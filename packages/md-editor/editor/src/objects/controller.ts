import type { QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import type { MsfeSourceRange } from "@quirekit/msfe-core";
import { EditorView } from "@quirekit/cm-view";
import { mdEditorMessages } from "../vue/messages";
import type { MdObjectBinding, MdObjectFacts, MdObjectGallery, MdObjectRect, MdObjectStyle, MdObjectSurfaceOptions } from "./types";
import { bindMdObjectSelection } from "./selection";
import { mdObjectFileName, readMdObjectFacts } from "./resolve";
import { collectMdObjectGallery, renderMdGalleryDiagrams } from "./gallery";
import { downloadMdObject, editMdObject, mdObjectActions, removeMdObject } from "./actions";

/** Room above the object for the toolbar and its gap. */
const barSpace = 44;

/** @param rect - Document-local rectangle. @returns Explicit CSS lengths for the native renderers. */
function style(rect: MdObjectRect): MdObjectStyle {
  return { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` };
}

/**
 * @param options - Current editor, overlay targets and native dialog entry points.
 * @returns Binding for one mounted document. Only selected objects request geometry updates.
 */
export function bindMdObjectSurface(options: MdObjectSurfaceOptions): MdObjectBinding {
  const { editor } = options;
  let gallery: MdObjectGallery | null = null, rendering: AbortController | null = null;
  let returnFocus: HTMLElement | null = null;
  const objects = bindMdObjectSelection({ ...options, changed: refresh, keydown, activate: () => preview(), preview });

  /** @returns The object that opened the preview, while it is still mounted. */
  function restoreFocus(): HTMLElement | null { return returnFocus?.isConnected ? returnFocus : null; }
  /** @returns Current permission, including after a clipboard prompt. */
  function readOnly(): boolean { return editor.state.readOnly || editor.mode === "locked"; }
  /** @returns Current source facts at the anchor, independent of the last paint. */
  function sourceFacts(): MdObjectFacts | null {
    const current = objects.selected, range = current?.anchor.getRange();
    return current && range ? readMdObjectFacts(editor, current.kind, range, current.element) : null;
  }
  /** Publish only the selected frame and currently open gallery. Scrolling remains CSS-owned. */
  function refresh(): void {
    const current = objects.selected, ring = objects.rect;
    if (!current && !gallery) { options.publish(null); return; }
    const facts = sourceFacts(), text = mdEditorMessages[options.locale()];
    const dock = ring && !gallery ? { ...ring, top: ring.top - barSpace, height: ring.height + barSpace } : null;
    options.publish({
      ring: ring && style(ring), dock: dock && style(dock), label: text.objectActions, gallery, execute, closeGallery, setIndex, restoreFocus,
      items: current && facts ? mdObjectActions(current.kind, facts, readOnly(), text) : [],
    });
  }
  /** @param index - Image selected by a gallery navigation control. */
  function setIndex(index: number): void {
    if (gallery && gallery.index !== index) { gallery = { ...gallery, index }; refresh(); }
  }
  /**
   * Opens the shared preview over every image and diagram in the document, starting at this object.
   * @param root - Element that receives focus when the preview closes.
   * @param range - Opening object; defaults to the selection.
   */
  function preview(root = objects.selected?.element, range: MsfeSourceRange | null | undefined = objects.selected?.anchor.getRange()): void {
    const view = EditorView.findFromDOM(editor.element);
    if (!view || !range) return;
    const next = collectMdObjectGallery(view, editor, range, mdEditorMessages[options.locale()].loadingPreview);
    if (!next.items.length) return;
    returnFocus = root ?? null; gallery = next; refresh();
    rendering?.abort(); rendering = new AbortController();
    const signal = rendering.signal;
    void renderMdGalleryDiagrams(view, next.pending, signal, (id, src) => {
      const current = gallery;
      if (current && !signal.aborted) { gallery = { ...current, items: current.items.map(item => item.id === id ? { ...item, src } : item) }; refresh(); }
    });
  }
  /** @param open - Preview visibility requested by the shared component. */
  function closeGallery(open: boolean): void {
    if (open) return;
    rendering?.abort(); rendering = null; gallery = null; refresh();
  }

  /** @param cut - Remove after the source reaches the clipboard. */
  async function copy(cut = false): Promise<void> {
    const current = objects.selected, range = current?.anchor.getRange();
    if (!current || !range) return;
    const source = editor.state.sliceDoc(range.from, range.to);
    try { await navigator.clipboard.writeText(source); } catch { return; }
    // A clipboard permission prompt may outlive this selection or even the entire editor.
    if (!cut || current !== objects.selected) return;
    const mapped = current.anchor.getRange();
    if (mapped && editor.state.sliceDoc(mapped.from, mapped.to) === source) remove(true);
  }
  /** @param cut - Record the removal as a cut. */
  function remove(cut = false): void {
    const current = objects.selected, range = current?.anchor.getRange();
    if (!current || !range || readOnly()) return;
    const command = removeMdObject(current.kind, range, cut);
    objects.clear();
    if (editor.run(command).ok) editor.focus();
  }
  /** @param rename - Open the whiteboard title task. */
  function edit(rename = false): void {
    const current = objects.selected, range = current?.anchor.getRange();
    if (!current || !range || readOnly()) return;
    // The dialog restores focus to its opener; hand it the text rather than the unmounting action bar.
    objects.clear(true);
    if (current.kind === "image") options.editImage?.(range);
    else if (current.kind === "mermaid" || current.kind === "textDiagram" || current.kind === "math")
      options.editPreview?.({ editor: editor, range, kind: current.kind === "math" ? "displayMath" : current.kind });
    else editMdObject(editor, current.kind, range, options.host, rename);
  }
  /** @param event - Toolbar intent. */
  function execute(event: QuireKitToolbarExecuteEvent): void {
    if (event.value === "edit" || event.value === "rename") edit(event.value === "rename");
    else if (event.value === "preview") preview();
    else if (event.value === "download") {
      const facts = sourceFacts();
      if (facts?.src) downloadMdObject(editor.element.ownerDocument, facts.src, mdObjectFileName(facts.title, facts.format));
    }
    else if (event.value === "copy" || event.value === "cut") void copy(event.value === "cut");
    else if (event.value === "delete") remove();
  }
  /** @param event - Key pressed while the object holds focus. */
  function keydown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    const mod = event.metaKey || event.ctrlKey, key = event.key.toLowerCase();
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      if (mod || event.altKey || event.shiftKey || !objects.moveCaret(event.key === "ArrowLeft" ? -1 : 1)) return;
    } else if (event.key === "Escape") objects.clear(true);
    else if (event.key === "Delete" || event.key === "Backspace") remove();
    else if (mod && (key === "c" || key === "x")) void copy(key === "x");
    else if (event.key === "Enter" && objects.selected?.kind === "image") preview();
    else return;
    event.preventDefault(); event.stopPropagation();
  }

  /** Stop pending previews before releasing DOM and source ownership. */
  function destroy(): void {
    rendering?.abort();
    objects.destroy();
    gallery = null; returnFocus = null;
  }
  return { destroy, refresh };
}
