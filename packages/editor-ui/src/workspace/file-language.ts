import type { QuireKitMenuEntry } from "@quirekit/ui/shared";

/**
 * @param locale - Active language of this editor instance.
 * @param label - Localized language submenu heading.
 * @param chinese - Localized name of the Chinese option.
 * @returns Language radio group for both desktop and single-panel menus.
 */
export function editorUIFileLanguage(locale: string, label: string, chinese: string): QuireKitMenuEntry {
  return {
    value: "language", label, icon: "languages", kind: "submenu",
    children: [{
      value: "language-options", label, kind: "radio-group", selectedValue: `lang-${locale}`,
      children: [
        { value: "lang-zh-CN", label: chinese, closeOnSelect: true },
        { value: "lang-en", label: "English", closeOnSelect: true }
      ]
    }]
  };
}

/**
 * @param value - Selected file action, possibly unrelated to language.
 * @returns The supported locale for a language action.
 */
export function editorUIFileLocale(value: string): "zh-CN" | "en" | undefined {
  return value === "lang-zh-CN" ? "zh-CN" : value === "lang-en" ? "en" : undefined;
}
