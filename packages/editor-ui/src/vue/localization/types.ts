import type { Ref } from "vue";

/** Interface languages used by the QuireKit editor workspaces. */
export type EditorWorkspaceLocale = "zh-CN" | "en";

/**
 * Localizes authored interface copy and fills its numbered placeholders.
 * A message may begin with a context and U+0004 (`"缩略图\u0004页面"`) when one Chinese text translates differently by place.
 */
export type EditorWorkspaceTranslate = (message: string, ...values: (string | number | undefined)[]) => string;

/** The language of one mounted editor, shared by its controls. */
export interface EditorWorkspaceLanguage {
  /** The current interface locale. */
  readonly locale: Readonly<Ref<EditorWorkspaceLocale>>;
  /** Translates product-owned interface text. */
  readonly t: EditorWorkspaceTranslate;
  /** @param locale - Language chosen in the workspace. */
  setLocale(locale: EditorWorkspaceLocale): void;
}
