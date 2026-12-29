import type { QuireEditor } from "@quirekit/core";
import { commitSearchDraft } from "@quirekit/extension-search";
import type { EditorUISearchCommand } from "@quirekit/editor-ui/controls";
import { classicEditorSelectionPopupSuppressMeta } from "@classic/shell/components/selection-popup/suppression";
import { revealClassicSearchActiveMatch } from "./activation";
import type { ClassicSearchSessionState } from "./types";

/**
 * Commits the query, then runs one selecting command without opening the selection popup.
 *
 * @param editor - Searched editor.
 * @param state - Session state.
 * @param command - Navigation, replacement, or direct selection.
 * @returns Whether a query was active.
 */
export function selectClassicSearchMatch(
  editor: QuireEditor,
  state: ClassicSearchSessionState,
  command: EditorUISearchCommand
): boolean {
  if (!commitSearchDraft(editor, state)) return false;
  const chain = editor.chain();
  const selected = command.kind === "next"
    ? chain.findNext()
    : command.kind === "previous"
      ? chain.findPrevious()
      : command.kind === "replace"
        ? chain.replaceSearchMatch(state.replaceText)
        : chain.selectSearchMatch(command.index);
  selected.setMeta(classicEditorSelectionPopupSuppressMeta, true).run();
  revealClassicSearchActiveMatch(editor);
  return true;
}
