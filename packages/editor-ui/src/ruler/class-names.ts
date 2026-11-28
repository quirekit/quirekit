import type { EditorRulerAppearance } from "./types";

/**
 * Names one ruler element with the shared class and, when given, the product's existing class.
 * @param name - Element part, such as `track` or `margin--left`. @param appearance - Host naming.
 * @returns Space-separated class list.
 */
export function editorRulerClass(name: string, appearance: Pick<EditorRulerAppearance, "legacyClassPrefix">): string {
  return appearance.legacyClassPrefix ? `qk-editor-ruler__${name} ${appearance.legacyClassPrefix}-${name}` : `qk-editor-ruler__${name}`;
}
