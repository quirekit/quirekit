import type { Editor } from "@quirekit/core";
import { textToolLabels, textTools } from "@quirekit/editor-ui-react";
import { formatting, sameFormatting, useEditorState } from "./selection";

/**
 * @param editor - Current instance or null for a hidden strip.
 * @param disabled - Host editing policy.
 * @param en - Use the English labels.
 * @returns Only controls installed on the document, in shared ribbon order.
 */
export function useTextTools(editor: Editor | null, disabled: boolean, en: boolean) {
  const flags = useEditorState(editor, formatting, sameFormatting);
  const items = flags && editor ? textTools.filter(({command}) => typeof editor.commands[command] === "function")
    .map(({value}) => ({
      value, label: textToolLabels[value][en ? 1 : 0], kind: "toggle" as const,
      icon: value, disabled, pressed: flags[value]
    })) : [];
  return { flags, items };
}

/**
 * @param editor - Current authority, checked again on activation.
 * @param value - Identifier from the visible command list.
 * @returns Whether the installed extension handled the command.
 */
export function executeTextTool(editor: Editor, value: string) {
  if (editor.isDestroyed || !editor.isEditable) return false;
  const tool = textTools.find(item => item.value === value);
  if (!tool || !editor.can()[tool.command]?.()) return false;
  const handled = editor.commands[tool.command]();
  if (handled) editor.commands.focus();
  return handled;
}
