import type { Ref } from "vue";
import type { EditorWorkspaceLocale, EditorWorkspaceTranslate } from "../../workspace/localization/types";

export type { EditorWorkspaceLocale, EditorWorkspaceTranslate } from "../../workspace/localization/types";

/** The language of one mounted editor, shared by its controls. */
export interface EditorWorkspaceLanguage {
  /** The current interface locale. */
  readonly locale: Readonly<Ref<EditorWorkspaceLocale>>;
  /** Translates product-owned interface text. */
  readonly t: EditorWorkspaceTranslate;
  /** @param locale - Language chosen in the workspace. */
  setLocale(locale: EditorWorkspaceLocale): void;
}
