import { deletionStart } from "@quirekit/core";
import { TextSelection } from "@quirekit/pm";
import { isWordNavigationShortcut } from "../../keyboard-navigation";
import { resolveGraphemeDeleteRange } from "./grapheme";
import type { DeleteDirection, DispatchCanvasFallbackKeyOptions } from "./types";

/**
 * Deletes an explicit selection, a word or to the line edge, a text grapheme, or a non-text document unit.
 * @param options - Editor and transaction dispatcher.
 * @param direction - Logical deletion direction.
 * @returns Whether deletion was applied.
 */
export function dispatchFallbackDelete(
  options: DispatchCanvasFallbackKeyOptions,
  direction: DeleteDirection
): boolean {
  const { selection, doc, tr } = options.editor.state.pm, { event } = options;
  // A word or line deletion selects what the same arrow shortcut with Shift would, then deletes it.
  const extended = selection.empty && (event.metaKey === true || isWordNavigationShortcut(event))
    && options.dispatchKeyboardSelection({ ...event, key: direction === "backward" ? "ArrowLeft" : "ArrowRight", shiftKey: true });
  if (extended || !selection.empty) {
    const current = options.editor.state.pm;
    if (current.selection.empty) return extended;
    options.dispatchTransaction(current.tr.deleteSelection());
    return true;
  }

  // Anchors that only mark a position stay; keymaps already joined at a textblock edge.
  const at = deletionStart(selection.$from, direction);
  if (at === null) return false;
  // PM/feature keymaps already handled structural ownership; only text deletion widens to a complete cluster.
  const range = selection instanceof TextSelection ? resolveGraphemeDeleteRange(doc.resolve(at), direction) : null;
  const [from, to] = range ? [range.from, range.to] : direction === "backward" ? [at - 1, at] : [at, at + 1];
  if (!range && (from < 1 || to > doc.content.size)) return false;
  options.dispatchTransaction(tr.delete(from, to));
  return true;
}
