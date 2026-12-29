import type { ClassicEditorImportedWebFontFamily, ClassicEditorLocale, ClassicEditorMountedFontFamily, ClassicEditorFontLibrary, ClassicEditorDocumentFontStatus } from "@classic/types";
import { classicCommonWordFontFamilies, createClassicFontOptionKey, projectClassicFontOptionSources, resolveClassicDocumentFontFamilies,
  type ClassicFontOptionSource, type ClassicFontTarget } from "@classic/shell/components/font-library/model";
import { expandClassicMountedFontWeights } from "@classic/shell/components/font-library/weights";
import { groupFontChoices } from "../../local-fonts/choices";
import type { LocalCatalog } from "../../local-fonts/types";
import { hiddenClassicFontCatalog } from "../../local-fonts/session";
import { createLogicalClassicFontOptionKey, classicHostFontMessage, resolveFontOptionAvailabilityMessage } from "./options";

/**
 * @param item - Logical resource, either installed or available from an imported provider.
 * @param availabilityMessage - Host-supplied substitution message, if any.
 * @param disabled - Resource request in progress.
 * @returns One searchable row preserving CSS identity and display labels.
 */
export function classicFontRow(item: ClassicFontOptionSource<ClassicEditorImportedWebFontFamily,ClassicEditorMountedFontFamily>,
  availabilityMessage = "", disabled = false) {
  const displayName = item.mounted?.displayName ?? item.imported?.displayName;
  return {
    value:item.imported === undefined ? createLogicalClassicFontOptionKey(item.family) : createClassicFontOptionKey(item.imported),
    label:displayName ?? item.family, family:item.family, keywords:[item.family,displayName ?? ""],
    current:item.current, availabilityMessage, disabled
  };
}

/**
 * @param family - Effective family at this selection.
 * @param defaults - Logical document and script defaults.
 * @param imported - Remotely managed resources.
 * @param mounted - Family and weight metadata from the host stylesheet.
 * @returns The canonical current, default, common and hosted inventory.
 */
export function classicFontSources(family:string | null, defaults:readonly string[],
  imported:readonly ClassicEditorImportedWebFontFamily[],mounted:readonly ClassicEditorMountedFontFamily[]) {
  return projectClassicFontOptionSources(family, defaults, imported, mounted, classicCommonWordFontFamilies);
}

/**
 * @param theme - Mounted document's font theme.
 * @param target - Active script.
 * @param family - Effective family in the selection, or null if mixed.
 * @param mounted - Host-provided family names or weighted pack.
 * @param locale - Label language.
 * @param catalog - Local catalog, available only when the picker is open.
 * @param localFirst - Show newly permitted families alongside the selected option.
 * @param library - Mounted document provider including imported choices and the shared recent history.
 * @param diagnostic - Current document substitution status.
 * @param hostStatuses - Already resolved logical families indexed by original name.
 * @returns Grouped rows and a stable current key for an editor with application-mounted fonts.
 */
export function classicMountedFontOptions(theme: unknown, target: ClassicFontTarget, family:string | null,
  mounted:readonly ClassicEditorMountedFontFamily[], locale:ClassicEditorLocale, catalog:LocalCatalog = hiddenClassicFontCatalog, localFirst = false,
  library?: ClassicEditorFontLibrary, diagnostic?:ClassicEditorDocumentFontStatus,
  hostStatuses?:ReadonlyMap<string,ClassicEditorDocumentFontStatus>) {
  const sources = classicFontSources(family,resolveClassicDocumentFontFamilies(theme,target),
    library?.importedFamilies ?? [],expandClassicMountedFontWeights(mounted,locale));
  const pending:string[] = [];
  const rows = sources.map(item => {
    const host = hostStatuses?.get(item.family);
    if (!item.imported && !item.mounted && !host) pending.push(item.family);
    const notice = (diagnostic && resolveFontOptionAvailabilityMessage(item.family,diagnostic,locale)) || classicHostFontMessage(host,locale);
    return classicFontRow(item,notice);
  });
  const current = rows.find(row => row.current);
  const options = groupFontChoices(rows,catalog,library?.recentFamilies ?? [],locale,createLogicalClassicFontOptionKey,localFirst);
  return {value:current?.value ?? null,label:current?.label ?? family,options,pending};
}
