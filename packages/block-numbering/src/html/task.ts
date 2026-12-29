import { onBlockEditorLocaleChange, readBlockEditorLocale, translateBlockText } from "@quirekit/block-editor/controls";
import type { BlockTaskRenderer } from "@quirekit/block-editor/controls";
import type { Editor } from "@quirekit/core";
const releases = new WeakMap<Node, () => void>();

/**
 * Mounts the same task control used by Markdown without introducing another checked-state owner.
 * @param element - Retained, zero-width widget mount.
 * @param editor - Canonical document session.
 * @param checked - Accepted task state.
 * @param getPos - Position after retained widget mapping.
 * @param render - Framework-native control mount.
 * @param readonly - Current editing permission.
 */
export function mountTaskCheckbox(element: HTMLElement, editor: Editor, checked: boolean, getPos: () => number | undefined, readonly: boolean, render: BlockTaskRenderer): void {
  element.style.paddingInlineEnd = "0";
  element.style.verticalAlign = "top";
  // The component owns focus and Space; the editor owns only the accepted transaction.
  element.dataset.qkNotProse = "";
  /** @returns Current accessible action without changing document state. */
  const label = () => translateBlockText(readBlockEditorLocale(editor), checked ? "标记为未完成" : "标记为已完成");
  const widget = render(element, {
    checked, readOnly: readonly, label: label(),
    /** @param value - User-requested state; the document remains the only authority. */
    onCheckedChange(value) {
      const position = getPos();
      if (!editor.isEditable || readonly || position === undefined || typeof value !== "boolean" || value === checked) return;
      const focused = element.contains(element.ownerDocument.activeElement);
      editor.chain().closeHistory().toggleWordTaskAtPosition({ position: position - 1 }).run();
      editor.commands.closeHistory();
      if (focused) restoreTaskFocus(editor, element.ownerDocument, position - 1);
    }
  });
  const releaseLocale = onBlockEditorLocaleChange(editor, () => widget.updateLabel(label()));
  releases.set(element, () => { releaseLocale(); widget.destroy(); });
}

/**
 * Returns native focus after the accepted frame replaces the old checked-state widget.
 * @param editor - Session that accepted the toggle.
 * @param document - Owner of the focused control.
 * @param position - Unchanged paragraph position.
 */
function restoreTaskFocus(editor: Editor, document: Document, position: number): void {
  const accepted = editor.state.doc;
  document.defaultView?.requestAnimationFrame(() => {
    if (editor.isDestroyed || editor.state.doc !== accepted) return;
    const paragraph = editor.view.nodeDOM?.(position);
    if (paragraph?.nodeType !== 1) return;
    (paragraph as Element).querySelector<HTMLInputElement>('[data-block-list-marker="task"] input')?.focus({ preventScroll: true });
  });
}

/** @param element - Removed widget; ordinary markers have no mounted component. */
export function destroyTaskCheckbox(element: Node): void {
  releases.get(element)?.();
  releases.delete(element);
}

/**
 * Static exports have no UI runtime or stylesheet, so preserve task semantics with a native control.
 * @param element - Serialized marker box.
 * @param checked - Canonical completion state.
 */
export function appendStaticTaskCheckbox(element: HTMLElement, checked: boolean): void {
  const input = element.ownerDocument.createElement("input");
  input.type = "checkbox";
  input.disabled = true;
  if (checked) input.setAttribute("checked", "");
  input.setAttribute("aria-label", checked ? "已完成" : "未完成");
  input.style.cssText = "width:16px;height:16px;margin:0;vertical-align:middle";
  element.replaceChildren(input);
}
