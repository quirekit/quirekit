import { canvasInternalClipboardMime } from "@quirekit/clipboard";
import type { ClassicEditorRenderContext } from "@classic/types";
import { createClassicEditorClipboardEvent, readClassicEditorClipboardEntries } from "./events";
import { readClassicEditorSystemClipboard, writeClassicEditorSystemClipboard } from "./system";
import type { ClassicEditorClipboardOperation } from "./types";

/**
 * @param context - Live input and clipboard owner.
 * @param operation - One of the advertised menu actions.
 * @param blocked - Host notification for denied system access.
 * @returns Whether the editor and system clipboard accepted the operation.
 */
export async function runClassicClipboard(
  context: Pick<ClassicEditorRenderContext, "root" | "editor">,
  operation: ClassicEditorClipboardOperation,
  blocked: () => void
): Promise<boolean> {
  const document = context.root.ownerDocument;
  const window = document.defaultView;
  const {editor} = context;
  if (!window || editor.isDestroyed || !editor.mountedView) return false;
  const {doc,selection} = editor.state.pm;
  const view = editor.mountedView;
  const sameTarget = () => !editor.isDestroyed && editor.mountedView === view && editor.isEditable
    && editor.state.pm.doc === doc && editor.state.pm.selection.eq(selection);
  if (operation === "paste" || operation === "paste-text") {
    // Read first: the browser permission prompt may move focus away from the editor.
    const content = await readClassicEditorSystemClipboard(window, operation === "paste-text");
    if (content === null) {
      blocked();
      return false;
    }
    if (!sameTarget()) return false;
    const input = focusEditorInput(context);
    if (input === null || (content.text === "" && content.html === null)) return false;
    const data = new window.DataTransfer();
    if (operation === "paste" && content.internal !== null) data.setData(canvasInternalClipboardMime, content.internal);
    if (operation === "paste" && content.html !== null) data.setData("text/html", content.html);
    data.setData("text/plain", content.text);
    return !input.dispatchEvent(createClassicEditorClipboardEvent(window, "paste", data));
  }
  const input = focusEditorInput(context);
  if (input === null) return false;
  // Capture formats without side effects, then cut only after the write succeeded.
  const captured = new window.DataTransfer();
  if (input.dispatchEvent(createClassicEditorClipboardEvent(window, "copy", captured))) return false;
  const entries = readClassicEditorClipboardEntries(captured);
  if (entries.length === 0) return false;
  if (!await writeClassicEditorSystemClipboard(document, entries)) {
    blocked();
    return false;
  }
  if (operation === "copy") return true;
  if (!sameTarget()) return false;
  const discard = new window.DataTransfer();
  const target = focusEditorInput(context);
  return target !== null && !target.dispatchEvent(createClassicEditorClipboardEvent(window, "cut", discard));
}

/**
 * Returns native focus to the editor and resolves its input proxy.
 *
 * @param context - Mounted product context.
 * @returns Focused editor text input, or null when focus did not land on one.
 */
function focusEditorInput(context: Pick<ClassicEditorRenderContext, "root" | "editor">): HTMLElement | null {
  // The focus command defers to the next frame; clipboard events need the input now.
  if (context.editor.isDestroyed || !context.editor.mountedView) return null;
  context.editor.view.focus();
  const active = context.root.ownerDocument.activeElement;
  return active instanceof HTMLElement && active.tagName === "TEXTAREA" ? active : null;
}
