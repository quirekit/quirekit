import { computed, ref, type Ref } from "vue";
import { useLocalFonts } from "../../local-fonts/access";
import { groupFontChoices } from "../../local-fonts/choices";
import type { ClassicEditorDocumentFontStatus, ClassicEditorImportedWebFontFamily, ClassicEditorMountedFontFamily, ClassicEditorRenderContext } from "@classic/types";
import { resolveBuiltinClassicEditorMessage } from "@classic/localization";
import {
  classicCommonWordFontFamilies,
  createClassicFontOptionKey,
  projectClassicFontOptionSources,
  resolveClassicDocumentFontFamilies,
  type ClassicFontTarget
} from "@classic/shell/components/font-library/model";
import { expandClassicMountedFontWeights } from "@classic/shell/components/font-library/weights";
import { createLogicalClassicFontOptionKey, resolveFontOptionAvailabilityMessage } from "./options";

/**
 * Projects picker choices from font facts instead of the complete refresh context.
 * @param context - Latest product context, including authoritative font diagnostics.
 * @param target - Current script target.
 * @param currentFamily - Effective logical selection family.
 * @param importedFamilies - Library snapshot invalidated by resource notifications.
 * @param mountedFamilies - Application-mounted font families.
 * @param recentFamilies - Newest-first browser-local font choices.
 * @param busyFamily - Current explicitly requested font installation.
 * @param open - Whether this picker needs the local catalog.
 * @returns Stable locale, current option identity and font picker inventory.
 */
export function useClassicFontOptions(
  context: Readonly<Ref<ClassicEditorRenderContext>>,
  target: Readonly<Ref<ClassicFontTarget>>,
  currentFamily: Readonly<Ref<string | null>>,
  importedFamilies: Readonly<Ref<readonly ClassicEditorImportedWebFontFamily[]>>,
  mountedFamilies: Readonly<Ref<readonly ClassicEditorMountedFontFamily[]>>,
  recentFamilies: Readonly<Ref<readonly string[]>>,
  busyFamily: Readonly<Ref<string>>,
  open: Readonly<Ref<boolean>>
) {
  const local = useLocalFonts(() => context.value.ownerDocument, open);
  const locale = computed(() => context.value.locale);
  const fontTheme = computed(() => context.value.editor.state.doc.attrs.fontTheme);
  const defaults = computed(() => resolveClassicDocumentFontFamilies(fontTheme.value, target.value));
  const mountedFaces = computed(() => expandClassicMountedFontWeights(mountedFamilies.value, locale.value));
  const sources = computed(() => projectClassicFontOptionSources(
    currentFamily.value,
    defaults.value,
    importedFamilies.value,
    mountedFaces.value,
    classicCommonWordFontFamilies
  ));
  // The runtime can publish a fresh diagnostic record with unchanged facts.
  // Scalar boundaries still notice genuine changes, including mutable providers.
  const requestedFamily = computed(() => context.value.instance.documentFontStatus?.requestedFamily ?? null);
  const renderedFamily = computed(() => context.value.instance.documentFontStatus?.renderedFamily ?? null);
  const status = computed(() => context.value.instance.documentFontStatus?.status ?? "pending");
  const source = computed(() => context.value.instance.documentFontStatus?.source ?? null);
  const diagnostic = computed<ClassicEditorDocumentFontStatus>(() => ({
    requestedFamily: requestedFamily.value, renderedFamily: renderedFamily.value,
    status: status.value, source: source.value
  }));
  // Families without imported or mounted bytes depend on the host. Rows ask for a probe when first
  // projected; the probe runs after the projection so the computed never writes state it reads.
  const hostStatuses = ref<ReadonlyMap<string, ClassicEditorDocumentFontStatus>>(new Map());
  const probing = new Set<string>();
  /** @param family - Logical family to probe on this host once. */
  function requestHostStatus(family: string): void {
    const key = normalizeFamily(family);
    if (probing.has(key)) return;
    probing.add(key);
    queueMicrotask(() => {
      void context.value.instance?.resolveFontFamily?.(family).then((resolved) => {
        hostStatuses.value = new Map(hostStatuses.value).set(key, resolved);
      });
    });
  }
  const currentFamilyOptionKey = computed(() => {
    const current = sources.value.find(item => item.current);
    if (current === undefined) return null;
    return current.imported === undefined
      ? createLogicalClassicFontOptionKey(current.family)
      : createClassicFontOptionKey(current.imported);
  });
  const base = computed(() => sources.value.map(projectOption));
  const fontPickerOptions = computed(() => groupFontChoices(
    base.value, local.catalog.value, recentFamilies.value, locale.value, createLogicalClassicFontOptionKey, local.localFirst.value
  ));

  /**
   * Projects one resource-aware source into a grouped Combobox row.
   *
   * @param item - Stable logical font source.
   * @returns One searchable picker item.
   */
  function projectOption(item: (typeof sources.value)[number]) {
    if (item.imported === undefined && item.mounted === undefined) requestHostStatus(item.family);
    const displayName = item.mounted?.displayName ?? item.imported?.displayName;
    return {
      value: item.imported === undefined
        ? createLogicalClassicFontOptionKey(item.family)
        : createClassicFontOptionKey(item.imported),
      label: displayName ?? item.family,
      family: item.family,
      keywords: [item.family, displayName ?? ""],
      current: item.current,
      availabilityMessage: resolveFontOptionAvailabilityMessage(item.family, diagnostic.value, locale.value)
        || resolveHostFontMessage(hostStatuses.value.get(normalizeFamily(item.family))),
      disabled: busyFamily.value !== ""
    };
  }
  /**
   * @param status - Host resolution of a logical family, if probed.
   * @returns "Substitute" label naming the rendered family, or an empty string when the family itself renders.
   */
  function resolveHostFontMessage(status: ClassicEditorDocumentFontStatus | undefined): string {
    if (status?.status === "substituted" && status.renderedFamily !== null) {
      return resolveBuiltinClassicEditorMessage(locale.value, "fontOptionSubstituted", { rendered: status.renderedFamily });
    }
    return status?.status === "unresolved" ? resolveBuiltinClassicEditorMessage(locale.value, "fontOptionUnresolved") : "";
  }
  return { locale, currentFamilyOptionKey, fontPickerOptions, requestLocalFonts: local.request };
}

/**
 * Normalizes one family for recent-list membership.
 *
 * @param family - Candidate CSS family.
 * @returns Stable case-insensitive identity.
 */
function normalizeFamily(family: string): string {
  return family.trim().toLocaleLowerCase("en-US");
}
