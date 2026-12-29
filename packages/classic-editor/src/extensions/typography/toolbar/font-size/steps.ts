import type { Editor } from "@quirekit/core";
import { resolveBuiltinClassicEditorMessage } from "@classic/localization";
import type { ClassicEditorLocale } from "@classic/types";

/** @param locale Active document language. @param editable Whether the current editor accepts formatting.
 * @returns The two size steps in ribbon order. */
export function classicFontSizeSteps(locale: ClassicEditorLocale, editable: boolean) {
  return [
    { value: "increase", label: resolveBuiltinClassicEditorMessage(locale, "increaseFontSize"), icon: "fontSizeIncrease", disabled: !editable },
    { value: "decrease", label: resolveBuiltinClassicEditorMessage(locale, "decreaseFontSize"), icon: "fontSizeDecrease", disabled: !editable }
  ] as const;
}

/** @param editor Editor owning the selection. @param value Chosen toolbar command.
 * @returns Whether the command applied to the current selection. */
export function runClassicFontSizeStep(editor: Editor, value: string | number): boolean {
  if (editor.isDestroyed || !editor.isEditable) return false;
  if (value === "increase") return editor.commands.increaseFontSize();
  if (value === "decrease") return editor.commands.decreaseFontSize();
  return false;
}
