import type { SimpleInstance, SimpleTextRect } from "../types";
import { alignSimpleInputText } from "./align";
import { readSimplePlainInput } from "./value";

/**
 * Normalizes the pinned plain input seam and aligns it over the canvas text, keeping native editing.
 * @param instance - Private runtime owned for its complete adapter lifetime.
 */
export function installSimplePlainInput(instance: SimpleInstance): void {
  const edit = instance.renderer.textEdit;
  const read = edit.getEditText, show = edit.showEditTextBox, open = edit.show;
  let intent = 0;
  /** @param options - Only a real double click should replace select-all with a caret. */
  edit.show = async function openInput(options): Promise<void> {
    const request = ++intent, { node, e } = options;
    const before = e ? node._textData.node.node.getBoundingClientRect() : undefined;
    await open.call(edit, options);
    const input = edit.textEditNode;
    if (!e || !before || request !== intent || !input || edit.getCurrentEditNode() !== node) return;
    // Opening can pan the canvas. Carry only the offset from the old text origin.
    const rect = input.getBoundingClientRect();
    const x = Math.max(rect.left + 5, Math.min(rect.right - 5, rect.left + 5 + e.clientX - before.left));
    const y = Math.max(rect.top + 3, Math.min(rect.bottom - 3, rect.top + 3 + e.clientY - before.top));
    placeCaret(input, x, y);
  };
  /** @returns Current native value, or the original reader before an input exists. */
  edit.getEditText = function readInput(): string {
    const input = edit.textEditNode;
    if (!input) return read.call(edit);
    return readSimplePlainInput(input);
  };
  /** @param options - Original presentation arguments, retaining vendor focus and placement. */
  edit.showEditTextBox = function showInput(options: unknown): void {
    show.call(edit, options);
    const input = edit.textEditNode;
    // A source ending in LF already has a meaningful terminal BR. Append its
    // caret placeholder without replacing children or resetting native selection.
    if (input?.lastChild?.nodeName === "BR") input.appendChild(input.ownerDocument.createElement("br"));
    const rect = (options as { rect?: SimpleTextRect } | undefined)?.rect;
    if (!input || !rect) return;
    alignSimpleInputText(input, rect);
    // A DOM range can be painted over the topic without transferring keyboard focus.
    // Preserve the vendor's selected placeholder or caret when focusing explicitly.
    const owner = input.ownerDocument;
    if (owner.activeElement !== input) {
      const selection = owner.getSelection();
      const range = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
      input.focus({ preventScroll: true });
      if (selection && range && input.contains(range.commonAncestorContainer)) {
        selection.removeAllRanges(); selection.addRange(range);
      }
    }
  };
}

/**
 * Resolves native line wrapping, font fallback and bidirectional text in the focused input.
 * @param input - Current topic editor.
 * @param x - Viewport coordinate along the text.
 * @param y - Viewport coordinate down the text.
 */
function placeCaret(input: HTMLElement, x: number, y: number): void {
  const owner = input.ownerDocument, selection = owner.getSelection();
  const point = owner.caretPositionFromPoint?.(x, y);
  if (point && input.contains(point.offsetNode)) {
    selection?.collapse(point.offsetNode, point.offset);
    return;
  }
  const range = owner.caretRangeFromPoint?.(x, y);
  if (range && input.contains(range.startContainer)) selection?.collapse(range.startContainer, range.startOffset);
}
