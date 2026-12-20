import {
  normalizeQuireDocumentFontTheme,
  quireDefaultDocumentFontTheme
} from "@quirekit/core";
import { useLocalFonts } from "../local-fonts/access";
import { groupFontChoices, localFontAction } from "../local-fonts/choices";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import type {
  ClassicEditorGlobalSettingsPanelState
} from "../../../preset/builtin/global-settings";
import {
  projectClassicFontOptionSources,
  resolveClassicDocumentFontFamilies,
  type ClassicFontTarget
} from "../../../shell/components/font-library/model";

/**
 * Owns document-level Chinese and Western font settings for the global panel.
 *
 * @param state - Stable global-settings panel state.
 * @returns Reactive script values, options, and commit operations.
 */
export function useDocumentFontSettings(
  state: ClassicEditorGlobalSettingsPanelState
) {
  let disposed = false;
  const libraryRevision = ref(0);
  const busyTarget = ref<ClassicFontTarget | null>(null);
  const errorMessage = ref("");
  const context = computed(() => state.context);
  const library = computed(() => context.value.instance.fontLibrary);
  watch(library, (currentLibrary, _previousLibrary, onCleanup) => {
    libraryRevision.value += 1;
    const unsubscribe = currentLibrary?.subscribe(() => {
      libraryRevision.value += 1;
    });
    if (unsubscribe !== undefined) onCleanup(unsubscribe);
  }, { immediate: true });
  onBeforeUnmount(() => { disposed = true; });

  const locale = computed(() => context.value.locale);
  const themeSource = computed(() => context.value.editor.state.doc.attrs.fontTheme);
  const theme = computed(() => normalizeQuireDocumentFontTheme(themeSource.value) ?? quireDefaultDocumentFontTheme);
  const importedFamilies = computed(() => {
    libraryRevision.value;
    return [...(library.value?.importedFamilies ?? [])];
  });
  const latinFamily = computed(() => theme.value.body.latin
    ?? quireDefaultDocumentFontTheme.body.latin
    ?? "Calibri");
  const eastAsiaFamily = computed(() => theme.value.body.eastAsia
    ?? quireDefaultDocumentFontTheme.body.eastAsia
    ?? "宋体");
  const latinOpen = ref(false);
  const eastAsiaOpen = ref(false);
  const local = useLocalFonts(() => context.value.ownerDocument, computed(() => latinOpen.value || eastAsiaOpen.value));
  const latinItems = computed(() => createItems("latin", latinFamily.value, latinOpen.value));
  const eastAsiaItems = computed(() => createItems("eastAsia", eastAsiaFamily.value, eastAsiaOpen.value));

  /**
   * @param target - Document script slot.
   * @param current - Logical family stored on this slot.
   * @param open - Whether the field needs its full catalog.
   * @returns Searchable choices with raw family names as document-level values.
   */
  function createItems(target: "latin" | "eastAsia", current: string, open: boolean) {
    const defaults = resolveClassicDocumentFontFamilies(themeSource.value, target);
    const base = projectClassicFontOptionSources(current, defaults, importedFamilies.value).map(source => ({
      value: source.family,
      label: source.imported?.displayName ?? source.family,
      family: source.family,
      current: source.current,
      disabled: false,
      availabilityMessage: "",
      keywords: [source.family, source.imported?.displayName ?? ""]
    }));
    if (!open) return base;
    return groupFontChoices(base, local.catalog.value, library.value?.recentFamilies ?? [],
      locale.value, name => name, local.localFirst.value);
  }

  /**
   * Installs one imported family when needed, then updates exactly one script slot.
   *
   * @param target - Latin or East Asian document theme slot.
   * @param value - Exact family emitted by the public Combobox.
   */
  async function commitFamily(
    target: Extract<ClassicFontTarget, "latin" | "eastAsia">,
    value: string | undefined
  ): Promise<void> {
    if (value === undefined || busyTarget.value !== null || disposed || !context.value.editor.isEditable) return;
    if (value === localFontAction) {
      local.request(target === "latin" ? latinOpen : eastAsiaOpen);
      return;
    }
    const requestedContext = context.value;
    const requestedLibrary = library.value;
    const imported = importedFamilies.value.find(entry => entry.family === value);
    busyTarget.value = target;
    errorMessage.value = "";
    try {
      const phase = requestedLibrary?.getStatus(value).phase;
      if (
        imported !== undefined
        && requestedLibrary !== undefined
        && !["installed", "local", "registered"].includes(phase ?? "")
      ) await requestedLibrary.install(value);
      // Async font loading must not write into a replaced editor or library.
      if (
        disposed
        || context.value.editor !== requestedContext.editor
        || library.value !== requestedLibrary
        || !requestedContext.editor.isEditable
      ) return;
      const applied = target === "latin"
        ? requestedContext.editor.commands.setDocumentLatinFontFamily(value)
        : requestedContext.editor.commands.setDocumentEastAsiaFontFamily(value);
      if (applied) requestedLibrary?.rememberRecentFamily(value);
    } catch (error) {
      if (!disposed) {
        errorMessage.value = error instanceof Error ? error.message : String(error);
      }
    } finally {
      busyTarget.value = null;
    }
  }

  return {
    busyTarget,
    errorMessage,
    latinFamily,
    eastAsiaFamily,
    latinItems,
    eastAsiaItems,
    latinOpen,
    eastAsiaOpen,
    commitFamily
  };
}
