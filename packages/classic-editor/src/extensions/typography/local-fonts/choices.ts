import { resolveBuiltinClassicEditorMessage, type BuiltinClassicEditorMessageKey } from "@classic/localization";
import { normalizeClassicFontFamily as key } from "@classic/shell/components/font-library/identity";
import type { ClassicEditorLocale } from "@classic/types";
import type { FontChoice, LocalCatalog } from "./types";

/** Separate from both logical and provider IDs so permission never applies a font. */
export const localFontAction = "access:local-fonts";

/**
 * Combines an editor's small resource list with the visible device catalog in one pass.
 * @param base - Existing logical and managed choices, current first.
 * @param catalog - Names available in the owner document while this picker is open.
 * @param recent - Previously applied family names in most-recent-first order.
 * @param locale - Active editor language.
 * @param valueForFamily - Converts an installed family into this field's logical choice.
 * @param localFirst - Keep the new choices where the user just requested them.
 * @returns Current, recent, common and local options with no empty headings or duplicate families.
 */
export function groupFontChoices(
  base: readonly FontChoice[], catalog: LocalCatalog, recent: readonly string[],
  locale: ClassicEditorLocale, valueForFamily: (family: string) => string, localFirst = false
): FontChoice[] {
  /** @param id - Picker message key. @returns Localized group or permission copy. */
  const message = (id: BuiltinClassicEditorMessageKey) => resolveBuiltinClassicEditorMessage(locale, id);
  const current: FontChoice[] = [], common: FontChoice[] = [], local: FontChoice[] = [];
  const recentGroup = message("recentFonts");
  const commonGroup = message("commonFonts");
  const localGroup = message("localFonts");
  const recentRows = new Map<string, FontChoice>();
  const seen = new Set<string>();
  /** @param family - Original spelling. @returns Exact browser family identity when known. */
  const identity = (family: string) => key(catalog.names.get(key(family))?.family ?? family);
  const order = new Set(recent.map(identity));

  /** @param item - A resource or device item. @param device - Whether the family only came from enumeration. */
  function append(item: FontChoice, device: boolean): void {
    const id = identity(item.family);
    if (seen.has(id)) return;
    seen.add(id);
    const installed = catalog.names.get(id);
    const choice = installed ? {
      ...item,
      keywords: [...(item.keywords ?? []), ...installed.keywords],
      family: /^(?:wingdings|webdings|symbol$|zapf dingbats|bodoni ornaments)/iu.test(installed.family) ? "" : item.family,
      availabilityMessage: ""
    } : item;
    if (item.current) current.push(order.has(id) ? { ...choice, group: recentGroup } : choice);
    else if (order.has(id)) recentRows.set(id, { ...choice, group: recentGroup });
    else if (device) local.push({ ...choice, group: localGroup });
    else common.push({ ...choice, group: commonGroup });
  }

  // Current, default and registered names keep their document spelling and provider identity.
  for (const item of base) append(item, false);
  for (const face of catalog.families) {
    append({
      family: face.family, value: valueForFamily(face.family),
      label: locale === "zh-CN" ? face.chinese ?? face.family : face.family,
      current: false, disabled: false, availabilityMessage: ""
    }, true);
  }
  const previous = [...order].flatMap(id => recentRows.get(id) ?? []);
  const rows = [...current, ...previous];
  // Keep access within the first screen, ahead of potentially long font-pack weight lists.
  if (catalog.phase !== "unsupported" && catalog.phase !== "ready") {
    const label = { prompt: "enableLocalFonts", loading: "readingLocalFonts",
      denied: "deniedLocalFonts", error: "retryLocalFonts" } as const;
    rows.push({
      value: localFontAction, label: message(label[catalog.phase]), group: localGroup,
      keywords: [localGroup], current: false, family: "", availabilityMessage: "",
      disabled: catalog.phase === "denied" || catalog.phase === "loading"
    });
  }
  return localFirst ? [...rows, ...local, ...common] : [...rows, ...common, ...local];
}
