import { createEditorFontSizeOptions, resolveEditorFontSizeControlValue } from "./font-size";

/**
 * Converts numeric and named size keys to stable combobox identities.
 * @param locale - Product menu language.
 * @returns Immutable rows shared across selections and editor instances.
 */
function sizeOptions(locale: "zh-CN" | "en") {
  return Object.freeze(createEditorFontSizeOptions(locale).map(option =>
    Object.freeze({ ...option, value: String(option.value) })
  ));
}

const options = { "zh-CN": sizeOptions("zh-CN"), en: sizeOptions("en") };

/**
 * Projects a canonical point size without reading an editor or a toolbar.
 * @param locale - Product menu language.
 * @param points - Current size in points, or null for mixed or unset.
 * @returns Selected field identity and stable localized options.
 */
export function projectFontSizeField(locale: "zh-CN" | "en", points: number | null) {
  const value = resolveEditorFontSizeControlValue(locale, points);
  return { value: value === null ? null : String(value), options: options[locale] };
}
