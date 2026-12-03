import type { SimpleInstance, SimpleTextRect } from "../types";
import { alignSimpleInputText } from "./align";
import { readSimplePlainInput } from "./value";

/**
 * Normalizes the pinned plain input seam and aligns it over the canvas text, keeping native editing.
 * @param instance - Private runtime owned for its complete adapter lifetime.
 */
export function installSimplePlainInput(instance: SimpleInstance): void {
  const edit = instance.renderer.textEdit;
  const read = edit.getEditText, show = edit.showEditTextBox;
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
