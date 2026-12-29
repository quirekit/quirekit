import type { Editor } from "@quirekit/core";
import { insertAttachmentReference } from "../../attachments/references";
import { translateBlockText } from "../../localization/text";
import { restoreBlockEditorFocus } from "../focus";
import { blockInsertItems } from "./catalog";
import { acceptBlockSlash, isDeferredBlockInsert } from "./execute";
import { BLOCK_INSERT_MENU_WIDTH, groupBlockInsertItems } from "./layout";
import type { BlockSuggestionState } from "./types";

/** @param editor - Active document. @param current - Trigger snapshot. @param locale - Interface language. @returns Ordered commands and accessible copy. */
export function blockSuggestionList(editor: Editor, current: BlockSuggestionState, locale: string) {
  if ("files" in current) {
    const needle = current.target.query.trim().toLocaleLowerCase();
    const results = current.files.filter(file => file.name.toLocaleLowerCase().includes(needle)
      || file.src.toLocaleLowerCase().includes(needle)).slice(0, 30);
    const group = translateBlockText(locale, "当前文档附件");
    return {
      title: translateBlockText(locale, "引用附件"), label: translateBlockText(locale, "文档附件"), width: "min(320px, calc(100vw - 32px))",
      empty: translateBlockText(locale, current.files.length ? "没有找到匹配的附件" : "文档中还没有附件"),
      items: results.map(file => ({ key: file.id, label: file.name, group, file, icon: null }))
    };
  }
  const groups = groupBlockInsertItems(blockInsertItems(editor, current.target.text.slice(1), true, locale));
  return {
    title: translateBlockText(locale, "斜杠插入菜单"), label: translateBlockText(locale, "内容块"), width: BLOCK_INSERT_MENU_WIDTH,
    empty: translateBlockText(locale, "没有匹配的内容块"),
    items: groups.flatMap(group => group.items.map(item => ({
      key: item.id, label: item.label, group: translateBlockText(locale, group.label), file: null, icon: item.icon
    })))
  };
}

/**
 * Accept only the original immutable trigger after the picker closes. Deferred commands own their own focus.
 * @param editor - Current document owner.
 * @param current - Snapshot captured before closing the list.
 * @param key - Selected item identity.
 * @param feedback - Localizable error channel.
 */
export function chooseBlockSuggestion(editor: Editor, current: BlockSuggestionState, key: string, feedback: (message: string) => void): void {
  if ("files" in current) {
    const file = current.files.find(item => item.id === key);
    if (file && insertAttachmentReference(editor, current.target, file)) {
      editor.commands.closeHistory();
      restoreBlockEditorFocus(editor);
      return;
    }
  } else if (acceptBlockSlash(editor, current.target, key)) {
    if (!isDeferredBlockInsert(key)) restoreBlockEditorFocus(editor);
    return;
  }
  feedback("插入位置已变化，请重新打开菜单");
}
