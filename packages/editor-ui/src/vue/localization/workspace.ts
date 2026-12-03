import { inject, provide, readonly, ref, watch, type InjectionKey } from "vue";
import type { EditorWorkspaceLanguage, EditorWorkspaceLocale } from "./types";

/**
 * @param english - Product-owned translations indexed by their Chinese text.
 * @returns Locale bindings for independent instances of one editor product.
 */
export function defineEditorWorkspaceLanguage(english: ReadonlyMap<string, string>) {
  const key: InjectionKey<EditorWorkspaceLanguage> = Symbol("Editor workspace language");

  /** @param locale - Target language. @param message - Source text. @param values - Placeholder values. @returns Translated interface text. */
  function text(locale: EditorWorkspaceLocale, message: string, ...values: (string | number | undefined)[]): string {
    const copy = locale === "en" ? english.get(message) ?? message : message;
    return values.length ? copy.replace(/\{(\d+)\}/gu, (token, index: string) => String(values[Number(index)] ?? token)) : copy;
  }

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
