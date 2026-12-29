import type { ClassicEditorDocumentFontStatus, ClassicEditorLocale, ClassicEditorFontLibrary } from "@classic/types";
import { resolveBuiltinClassicEditorMessage } from "@classic/localization";
import { createClassicFontOptionKey, resolveClassicFontAvailabilityDiagnostic } from "@classic/shell/components/font-library/model";

/** Non-imported family identity is independent of the local Font Hub catalog. */
export const logicalClassicFontOptionPrefix = "logical:";

/**
 * Localizes one authoritative document-font diagnostic for an option row.
 *
 * @param family - Logical family represented by the option.
 * @param status - Authoritative document font diagnostics.
 * @param locale - Current product language.
 * @returns Localized diagnostic, or an empty string when no warning applies.
 */
export function resolveFontOptionAvailabilityMessage(
  family: string,
  status: ClassicEditorDocumentFontStatus | undefined,
  locale: ClassicEditorLocale
): string {
  const diagnostic = resolveClassicFontAvailabilityDiagnostic(family, status);
  if (
    diagnostic === "substituted"
    && status?.requestedFamily !== null
    && status?.requestedFamily !== undefined
    && status.renderedFamily !== null
  ) {
    return resolveBuiltinClassicEditorMessage(locale, "fontSubstituted", {
      requested: status.requestedFamily,
      rendered: status.renderedFamily
    });
  }
  return diagnostic === "unresolved" && status?.requestedFamily != null
    ? resolveBuiltinClassicEditorMessage(locale, "fontUnresolved", { requested: status.requestedFamily })
    : "";
}

/**
 * Creates a synthetic option identity for a logical family absent from the Hub.
 *
 * @param family - Logical requested document family.
 * @returns Stable selector identity used for current/default presentation.
 */
export function createLogicalClassicFontOptionKey(family: string): string {
  return `${logicalClassicFontOptionPrefix}${family}`;
}

/** @param key - Font option or provider identifier. @returns The original logical name for a non-provider choice. */
export function classicLogicalFontName(key:string): string | undefined {
  return key.startsWith(logicalClassicFontOptionPrefix) ? key.slice(logicalClassicFontOptionPrefix.length) : undefined;
}

/** @param key - Selected value. @param library - Current installation authority. @returns An exact family known to the active host. */
export function classicFontChoiceName(key:string, library?: ClassicEditorFontLibrary): string | undefined {
  return classicLogicalFontName(key) ?? library?.importedFamilies.find(font => createClassicFontOptionKey(font) === key)?.family;
}

/** @param status - Host diagnostic. @param locale - Product language. @returns Copy for a substitute or unresolved font. */
export function classicHostFontMessage(status:ClassicEditorDocumentFontStatus | undefined, locale:ClassicEditorLocale):string {
  if (status?.status === "substituted" && status.renderedFamily !== null) {
    return resolveBuiltinClassicEditorMessage(locale,"fontOptionSubstituted",{rendered:status.renderedFamily});
  }
  return status?.status === "unresolved" ? resolveBuiltinClassicEditorMessage(locale,"fontOptionUnresolved") : "";
}
