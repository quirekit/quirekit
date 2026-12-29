import type { Editor } from "@quirekit/core";
import { normalizeEditorFontSizeInput } from "@quirekit/editor-ui/formatting";
import { restoreBlockEditorFocus } from "../focus";
import { blockInsertItems } from "../insert/catalog";

/**
 * Resolve only insertions that run directly. Media and other deferred tasks require a host panel.
 * @param editor - Canonical command owner.
 * @param value - Stable catalog intent.
 * @returns The installed action, without creating a transaction while projecting the menu.
 */
function directInsertion(editor: Editor, value: string): (() => boolean) | undefined {
  const commands = editor.commands;
  switch (value) {
    case "bulletList":
      if (typeof commands.toggleBlockList === "function") return () => editor.chain().toggleBlockList("bullet").run();
      if (typeof commands.toggleBulletList === "function") return () => editor.chain().toggleBulletList().run();
      break;
    case "orderedList":
      if (typeof commands.toggleBlockList === "function") return () => editor.chain().toggleBlockList("ordered").run();
      if (typeof commands.toggleOrderedList === "function") return () => editor.chain().toggleOrderedList().run();
      break;
    case "taskList":
      if (typeof commands.toggleBlockList === "function") return () => editor.chain().toggleBlockList("task").run();
      break;
    case "blockquote":
      if (typeof commands.toggleBlockquote === "function") return () => editor.chain().toggleBlockquote().run();
      break;
    case "codeBlock":
      if (typeof commands.toggleCodeBlock === "function") return () => editor.chain().toggleCodeBlock().run();
      break;
    case "horizontalRule":
      if (typeof commands.setHorizontalRule === "function") return () => editor.chain().setHorizontalRule().run();
      break;
    case "paragraph":
      if (typeof commands.setNode === "function") return () => editor.chain().setNode("paragraph").run();
      break;
    default:
      if (/^heading:[1-6]$/.test(value) && typeof commands.setHeading === "function") {
        const level = Number(value.slice(8)) as 1 | 2 | 3 | 4 | 5 | 6;
        return () => editor.chain().setHeading({ level }).run();
      }
  }
}

/** @param editor - Installed extensions and schema. @returns Direct menu commands in the product catalog order. */
export function blockToolbarInsertItems(editor: Editor) {
  return blockInsertItems(editor, "", false, "zh-CN")
    .filter(item => directInsertion(editor, item.id))
    .map(({ id, label, icon }) => ({ value: id, label, icon }));
}

/**
 * Maps product intents to typed commands without duplicating feature behavior.
 * @param editor - Canonical document session.
 * @param value - Public toolbar intent.
 * @param returnFocus - A nested palette can retain focus until it closes.
 * @returns Whether an admitted command succeeded.
 */
export function executeBlockToolbarAction(editor: Editor, value: string, returnFocus = true): boolean {
  if (!editor.isEditable) return false;
  const applied = applyBlockToolbarAction(editor, value);
  if (applied && returnFocus) restoreBlockEditorFocus(editor);
  return applied;
}

/** @param editor - Canonical document session. @param value - Admitted toolbar intent. @returns Whether the command was applied. */
function applyBlockToolbarAction(editor: Editor, value: string): boolean {
  const insert = directInsertion(editor, value);
  if (insert) return insert();
  const chain = editor.chain();
  if (value.startsWith("align:") && typeof editor.commands.setBlockParagraph === "function") return chain.closeHistory().setBlockParagraph({ field: "alignment", value: value.slice(6) as "start" | "center" | "end" | "justify" }).run();
  if ((value === "indent" || value === "outdent") && typeof editor.commands.indentBlockParagraph === "function") {
    const list = editor.storage.blockLists as { kind(node: typeof editor.state.doc, doc: typeof editor.state.doc): unknown } | undefined;
    const selection = editor.state.pm.selection;
    const first = selection.$from.parent.isTextblock ? selection.$from.parent : selection.$from.nodeAfter;
    if (!first || !list?.kind(first, editor.state.doc)) return chain.closeHistory().indentBlockParagraph(value === "indent" ? 1 : -1).run();
  }
  switch (value) {
    case "undo": return typeof editor.commands.undo === "function" && chain.undo().run();
    case "redo": return typeof editor.commands.redo === "function" && chain.redo().run();
    case "bold": return typeof editor.commands.toggleBold === "function" && chain.toggleBold().run();
    case "italic": return typeof editor.commands.toggleItalic === "function" && chain.toggleItalic().run();
    case "underline": return typeof editor.commands.toggleUnderline === "function" && chain.toggleUnderline().run();
    case "strike": return typeof editor.commands.toggleStrike === "function" && chain.toggleStrike().run();
    case "code": return typeof editor.commands.toggleCode === "function" && chain.toggleCode().run();
    case "superscript": return typeof editor.commands.toggleSuperscript === "function" && chain.toggleSuperscript().run();
    case "subscript": return typeof editor.commands.toggleSubscript === "function" && chain.toggleSubscript().run();
    case "clearFormatting": return typeof editor.commands.clearFormatting === "function" && chain.clearFormatting().run();
    case "formatPainter": return typeof editor.commands.toggleFormatPainter === "function" && chain.toggleFormatPainter().run();
    case "growFont": return typeof editor.commands.increaseFontSize === "function" && chain.increaseFontSize().run();
    case "shrinkFont": return typeof editor.commands.decreaseFontSize === "function" && chain.decreaseFontSize().run();
    case "copyFormatting": return typeof editor.commands.copyFormatting === "function" && chain.copyFormatting().run();
    case "pasteFormatting": return typeof editor.commands.pasteFormatting === "function" && chain.pasteFormatting().run();
    case "background:default": return typeof editor.commands.unsetBackgroundColor === "function" && chain.unsetBackgroundColor().run();
    case "indent": return typeof editor.commands.changeBlockListLevel === "function" ? chain.changeBlockListLevel(1).run() : typeof editor.commands.sinkListItem === "function" && chain.sinkListItem("listItem").run();
    case "outdent": return typeof editor.commands.changeBlockListLevel === "function" ? chain.changeBlockListLevel(-1).run() : typeof editor.commands.liftListItem === "function" && chain.liftListItem("listItem").run();
    case "font:default": return typeof editor.commands.unsetFontFamily === "function" && chain.unsetFontFamily().run();
    case "color:default": return typeof editor.commands.unsetColor === "function" && chain.unsetColor().run();
  }
  if (value.startsWith("size:")) { const points = normalizeEditorFontSizeInput(value.slice(5)); return points !== null && chain.setFontSize(`${points}pt`).run(); }
  if (value.startsWith("font:") && value.length > 5 && !/[;{}<>]/u.test(value)) return chain.setFontFamily(value.slice(5)).run();
  if (/^color:#[a-f\d]{6}$/i.test(value)) return chain.setColor(value.slice(6)).run();
  if (/^background:#[a-f\d]{6}$/i.test(value)) return chain.setBackgroundColor(value.slice(11)).run();
  return false;
}

/**
 * @param editor - Command owner.
 * @param value - The routed toolbar intent.
 * @returns Action feedback when the result cannot be read directly from the document.
 */
export function runBlockToolbarAction(editor: Editor, value: string) {
  const applied = executeBlockToolbarAction(editor, value);
  if (value === "copyFormatting") return applied ? "已复制格式。选中目标文字，再点“粘贴格式”" : "当前内容无法复制格式";
  if (value === "pasteFormatting") return applied
    ? editor.state.pm.selection.empty ? "格式已用于接下来输入的文字" : "已粘贴格式，可继续应用到其他文字"
    : "格式未改变：目标格式相同或当前内容不允许修改";
  return undefined;
}
