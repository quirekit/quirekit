import type { QuireEditor, QuireEditorTransactionEvent } from "@quirekit/core";
import type { ClassicSearchMode, ClassicSearchSessionState } from "./types";

/** Longest selection copied into the query when the panel opens. */
const maximumPrefillLength = 120;

/** @returns The initial search draft, scoped to one editor. */
export function createClassicSearchDraft(): ClassicSearchSessionState {
  return {
    open: false,
    mode: "find",
    findText: "",
    replaceText: "",
    caseSensitive: false,
    wholeWord: false,
    ignoreWidth: false,
    inSelection: false,
    scopeRange: null,
    focusRequest: 0
  };
}

/**
 * @param editor - Current editor and selection.
 * @param previous - Last query and options owned by this editor.
 * @param mode - Requested search operation.
 * @returns A fresh panel draft. A short selection prefills the query, a longer one defines the optional scope.
 */
export function openClassicSearchDraft(editor: QuireEditor, previous: ClassicSearchSessionState, mode: ClassicSearchMode): ClassicSearchSessionState {
  const selected = readPrefill(editor);
  const {from, to} = editor.state.pm.selection;
  return {
    ...previous,
    mode: editor.isEditable ? mode : "find",
    findText: selected ?? previous.findText,
    scopeRange: previous.open ? previous.scopeRange : selected === null && to > from ? {from,to} : null,
    inSelection: previous.open && previous.inSelection,
    open: true,
    focusRequest: previous.focusRequest + 1
  };
}

/**
 * @param range - Scope captured when opening the panel.
 * @param transaction - Applied change.
 * @returns Mapped scope including edits on both boundaries.
 */
export function mapClassicSearchRange(range: ClassicSearchSessionState["scopeRange"], transaction: QuireEditorTransactionEvent["transaction"]) {
  if (!range || !transaction.docChanged) return range;
  return {from:transaction.mapping.map(range.from,-1), to:transaction.mapping.map(range.to,1)};
}

/**
 * Reads a short single-block selection used as the initial query.
 *
 * @param editor - Editor instance.
 * @returns Selected text, or null when the selection is empty, multi-block, or long.
 */
function readPrefill(editor: QuireEditor): string | null {
  const { from, to, $from, $to } = editor.state.pm.selection;
  if (from === to || $from.parent !== $to.parent || to - from > maximumPrefillLength) return null;
  const text = editor.state.pm.doc.textBetween(from, to, "", "");
  return text.trim().length === 0 ? null : text;
}
