import { canInsertSourceBlock, type MsfeEditor, type MsfeTarget } from "@quirekit/msfe-core";
import type { MdEditorLocale } from "../types";
import type { MdDialogKind } from "../vue/dialogs/types";
import type { MdChromeIntents } from "../vue/mobile/types";
import { runToolbarAction } from "../vue/toolbar/actions";
import { isBlockInsertionIntent } from "../vue/toolbar/insertion";
import { formattingRejected } from "../vue/toolbar/availability";
import { MD_HOST_INSERTION_PREFIX, openMdHostInsertionAtSelection } from "../vue/insertions/registry";
/** @param editor - Canonical command owner. @param value - Installed chrome action. @param locale - Content language. @param target - Fresh original intent. @param intents - Product workspaces, shared by every entry.
 * @param openObject - Optional framework-owned graphical workspace. */
export function dispatchMdIntent(editor: MsfeEditor, value: string, locale: MdEditorLocale, target: MsfeTarget | undefined, intents: MdChromeIntents, openObject?: () => void): void {
  if (isBlockInsertionIntent(value)) {
    // Explicit activation also validates document/instance identity, composition
    // and permission before opening a deferred workspace at the captured range.
    if (!editor.can(state => canInsertSourceBlock(state) ? {} : null, target)) return;
  }
  if (value.startsWith(MD_HOST_INSERTION_PREFIX)) openMdHostInsertionAtSelection(editor, value, target);
  else if (["dataView", "flowchart", "mindMap", "whiteboard"].includes(value)) openObject?.();
  else if (value === "exportTemplate") intents.template?.();
  else if (value === "comment") intents.comment?.();
  else if (value === "shortcuts") intents.shortcuts?.();
  else if (value === "comments-panel") intents.comments?.();
  else if (value === "comment-document") intents.documentComment?.();
  else if (value === "comment-previous" || value === "comment-next") intents.commentStep?.(value === "comment-next" ? 1 : -1);
  else if (value.startsWith("export:")) intents.file("formatExport", value.slice(7));
  else if (["markdown", "wordImport", "wordExport"].includes(value)) intents.file(value === "markdown" ? "markdownImport" : value as "wordImport");
  else if (["link", "image", "inlineMath", "displayMath", "mermaid", "textDiagram"].includes(value)) intents.edit(value as MdDialogKind, target);
  else { if (runToolbarAction(editor, value, locale, target) === false) intents.feedback?.(formattingRejected(locale)); editor.focus(); }
}
