import type { ClassicEditorLocale, ClassicEditorWebFontFamily } from "@classic/types";
import { resolveClassicFontPreviewFamily, resolveClassicFontPreviewText, resolveClassicFontScriptLabels,
  resolveClassicFontScriptFilterOptions, resolveClassicFontScriptFilterSubsets } from "./font-preview";

/** @param locale - Document language. @returns Script filters and a localized preview for embedded or standalone font catalogs. */
export function classicFontHubPresentation(locale:ClassicEditorLocale) {
  return {
    scripts:resolveClassicFontScriptFilterOptions(locale).map(item => ({
      ...item,subsets:resolveClassicFontScriptFilterSubsets(item.value)
    })),
    /** @param font - Provider catalog entry. @returns Display face, representative text and script tags. */
    describeFamily(font:ClassicEditorWebFontFamily) {
      return {cssFamily:resolveClassicFontPreviewFamily(font),sample:resolveClassicFontPreviewText(font),
        scripts:resolveClassicFontScriptLabels(font,locale)};
    }
  };
}
