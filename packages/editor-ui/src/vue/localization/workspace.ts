import { inject, provide, readonly, ref, watch, type InjectionKey } from "vue";
import { createEditorWorkspaceText } from "../../workspace/localization/translate";
import type { EditorWorkspaceLanguage, EditorWorkspaceLocale } from "./types";

/**
 * @param english - Product-owned translations or the shared translator built from them.
 * @returns Locale bindings for independent instances of one editor product.
 */
export function defineEditorWorkspaceLanguage(english: ReadonlyMap<string, string> | ReturnType<typeof createEditorWorkspaceText>) {
  const key: InjectionKey<EditorWorkspaceLanguage> = Symbol("Editor workspace language");
  const text = typeof english === "function" ? english : createEditorWorkspaceText(english);

  /** @param read - Reactive host locale. @param change - Reports a choice in the workspace. @returns The instance language. */
  function provideLanguage(read: () => EditorWorkspaceLocale | undefined, change: (locale: EditorWorkspaceLocale) => void): EditorWorkspaceLanguage {
    const locale = ref<EditorWorkspaceLocale>(read() ?? "zh-CN");
    watch(read, value => { locale.value = value ?? "zh-CN"; });
    const language: EditorWorkspaceLanguage = {
      locale: readonly(locale),
      t: (message, ...values) => text(locale.value, message, ...values),
      setLocale(next) {
        if (next === locale.value) return;
        locale.value = next;
        change(next);
      }
    };
    provide(key, language);
    return language;
  }

  const defaultLanguage: EditorWorkspaceLanguage = {
    locale: readonly(ref<EditorWorkspaceLocale>("zh-CN")),
    t: (message, ...values) => text("zh-CN", message, ...values),
    setLocale() {}
  };

  /** @returns Language of the containing workspace or the Chinese defaults for standalone controls. */
  function useLanguage(): EditorWorkspaceLanguage { return inject(key, defaultLanguage); }

  return { text, provideLanguage, useLanguage };
}
