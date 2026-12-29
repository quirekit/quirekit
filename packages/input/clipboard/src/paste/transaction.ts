import type { QuireEditor, QuireMountedEditorView } from "@quirekit/core";
import { closeHistory, type Slice } from "@quirekit/pm";
import type { QuireClipboardResourcePastePreparation } from "../types";
import { replaceSelectionWithBlocks } from "./blocks";
import { textOnlySlice } from "./text-only";

/**
 * Composes structural replacement and resources before a single guarded commit.
 * @param editor - Receiving editor.
 * @param view - Input owner.
 * @param slice - Parsed source before optional resource remapping.
 * @param resources - Already prepared, side-effect-free resource contributions.
 * @param requireResourcePlacement - Require a feature to supply an exact destination.
 */
export function commitQuireClipboardPaste(
  editor: QuireEditor, view: QuireMountedEditorView, slice: Slice,
  resources: QuireClipboardResourcePastePreparation | null,
  requireResourcePlacement = false
): void {
  const before = editor.state.pm;
  const transaction = before.tr;
  const source = resources?.slice ?? slice;
  // Domain adapters receive the same transaction as resources; no intermediate
  // selection or history entry can escape if geometry/protection rejects it.
  if (view.someProp("quireClipboardPaste", prepare => prepare(transaction, source, view)) !== true) {
    if (requireResourcePlacement) transaction.setMeta("preventDispatch", true);
    else if (!replaceSelectionWithBlocks(transaction, source)) transaction.replaceSelection(source);
  }
  const omitted = (resources?.contributions ?? []).reduce((sum, contribution) => sum + (contribution.omitted ?? 0), 0);
  if (transaction.getMeta("preventDispatch") === true) {
    editor.emit("clipboardPasteResult", { editor, transaction, status: "rejected", reason: "prevent-dispatch", omitted });
    return;
  }
  const carried = resources?.carried ?? (() => undefined);
  for (const contribution of resources?.contributions ?? []) contribution.apply(transaction, carried);
  /** @param attempt - Paste to commit as its own history step. @returns Whether the document took it. */
  const commit = (attempt: typeof transaction): boolean => {
    closeHistory(attempt);
    editor.dispatchTransaction(attempt.setMeta("uiEvent", "paste"));
    // Core/filterTransaction may refuse a valid plan. Comparing state identity also
    // accepts equal-content pastes and revision-owned rewritten transactions.
    return editor.state.pm !== before;
  };
  if (commit(transaction)) {
    editor.emit("clipboardPasteResult", { editor, transaction, status: "applied", reason: null, omitted });
    return;
  }
  // What a rule refused as copied still goes in as its text, so a paste is never lost without a word.
  for (const marks of [true, false]) {
    const text = textOnlySlice(source, before.schema, marks);
    if (text === null) break;
    const retry = before.tr;
    if (!replaceSelectionWithBlocks(retry, text)) retry.replaceSelection(text);
    if (commit(retry)) {
      editor.emit("clipboardPasteResult", { editor, transaction: retry, status: "applied", reason: null, omitted, textOnly: true });
      return;
    }
  }
  editor.emit("clipboardPasteResult", { editor, transaction, status: "rejected", reason: "filtered", omitted });
}
