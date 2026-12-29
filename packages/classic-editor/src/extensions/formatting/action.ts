import { textTools } from "@quirekit/editor-ui/workspace";
import { getBuiltinClassicEditorText } from "../../localization";
import type { ClassicEditorActionDefinition } from "../../types";

/**
 * Keep existing contribution IDs and let specialized marks supply their effective state.
 * @param name - Mark installed by the extension.
 * @param isActive - Optional inheritance-aware or style-aware reader.
 * @returns Action shared by the ribbon and selection toolbar.
 */
export function createTextAction(name: typeof textTools[number]["value"], isActive?: ClassicEditorActionDefinition["isActive"]): ClassicEditorActionDefinition {
  const { command, order } = textTools.find(tool => tool.value === name)!;
  return {
    id: "format." + name, label: getBuiltinClassicEditorText(name), icon: name, group: "formatting", order,
    run: ({ editor }) => editor.commands[command](),
    canExecute: ({ editor }) => editor.isEditable && editor.can()[command](),
    isActive: isActive ?? (({ editor }) => editor.isActive(name))
  };
}
