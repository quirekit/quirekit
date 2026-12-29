import { normalizeQuireDocumentFontTheme, quireDefaultDocumentFontTheme, type QuireEditor } from "@quirekit/core";
import type { ClassicEditorLocale } from "../../../types";
import { projectClassicFontOptionSources, resolveClassicDocumentFontFamilies } from "../../../shell/components/font-library/model";
import { groupFontChoices } from "../local-fonts/choices";
import type { LocalCatalog } from "../local-fonts/types";

/** @param source - Serialized document font theme. @param target - Body script. @returns Effective document face. */
export function classicDocumentFontFamily(source: unknown, target: "latin" | "eastAsia"): string {
  const theme = normalizeQuireDocumentFontTheme(source) ?? quireDefaultDocumentFontTheme;
  return theme.body[target] ?? quireDefaultDocumentFontTheme.body[target] ?? (target === "latin" ? "Calibri" : "宋体");
}

/**
 * @param source - Current document font theme.
 * @param target - Body script to edit.
 * @param locale - Product language.
 * @param imported - Imported families supplied by the document owner.
 * @param catalog - Visible device catalog, omitted for a collapsed picker.
 * @param recent - Recent families known to the product.
 * @param localFirst - Reveal device choices following an explicit request.
 * @returns Current-first choices preserving the logical face and provider labels.
 */
export function classicDocumentFontOptions(
  source: unknown, target: "latin" | "eastAsia", locale: ClassicEditorLocale,
  imported: readonly { family: string; displayName?: string | undefined }[],
  catalog?: LocalCatalog, recent: readonly string[] = [], localFirst = false
) {
  const current = classicDocumentFontFamily(source, target);
  const defaults = resolveClassicDocumentFontFamilies(source, target);
  const base = projectClassicFontOptionSources(current, defaults, imported).map(item => ({
    value: item.family, label: item.imported?.displayName ?? item.family, family: item.family,
    current: item.current, disabled: false, availabilityMessage: "", keywords: [item.family, item.imported?.displayName ?? ""]
  }));
  return catalog ? groupFontChoices(base, catalog, recent, locale, name => name, localFirst) : base;
}

/**
 * @param editor - Target document, after any asynchronous family installation.
 * @param target - Only this script slot may be updated.
 * @param value - Requested font family.
 * @returns Whether the command committed the change.
 */
export function applyClassicDocumentFont(editor: QuireEditor, target: "latin" | "eastAsia", value: string): boolean {
  if (editor.isDestroyed || !editor.isEditable) return false;
  return target === "latin" ? editor.commands.setDocumentLatinFontFamily(value)
    : editor.commands.setDocumentEastAsiaFontFamily(value);
}
