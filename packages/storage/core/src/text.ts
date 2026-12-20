import type { StorageText } from "./contract/index.js";

/**
 * Picks the text for a locale: exact match, then language, then English, then any.
 *
 * @param text - Plain or localized text.
 * @param locale - BCP 47 locale.
 * @returns Text to display.
 */
export function resolveStorageText(text: StorageText, locale: string): string {
  if (typeof text === "string") return text;
  const language = locale.split("-")[0] ?? locale;
  const related = Object.keys(text).find(key => key.split("-")[0] === language);
  return text[locale] ?? (related === undefined ? undefined : text[related]) ?? text["en"] ?? Object.values(text)[0] ?? "";
}
