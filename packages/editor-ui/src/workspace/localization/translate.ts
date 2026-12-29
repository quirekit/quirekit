import { fillPlaceholders } from "./placeholders";
import { createEnglishMessageLookup } from "./templates";
import type { EditorWorkspaceLocale } from "./types";

/** Separates an optional translation context from the Chinese text, as in gettext catalogs. */
const contextSeparator = "\u0004";

/**
 * @param english - Product-owned translations indexed by their Chinese text.
 * @returns A translator for any host language binding, including native plugins.
 */
export function createEditorWorkspaceText(english: ReadonlyMap<string, string>) {
  const englishMessage = createEnglishMessageLookup(english);

  /** @param locale - Target language. @param message - Source text. @param values - Placeholder values. @returns Translated interface text. */
  function text(locale: EditorWorkspaceLocale, message: string, ...values: (string | number | undefined)[]): string {
    // "context\u0004text" tells apart one Chinese text that translates differently by context.
    const separator = message.indexOf(contextSeparator);
    const source = separator < 0 ? message : message.slice(separator + 1);
    // Finished messages from headless packages arrive without values and match placeholder entries.
    const copy = locale !== "en" ? source
      : english.get(message) ?? (values.length ? english.get(source) : englishMessage(source)) ?? source;
    return values.length ? fillPlaceholders(copy, index => values[index] === undefined ? undefined : String(values[index])) : copy;
  }

  return text;
}
