import { commitClassicFont } from "../toolbar/font-family/commit";
import { applyClassicDocumentFont, classicDocumentFontFamily, classicDocumentFontOptions } from "./model";
import { useLocalFonts } from "../local-fonts/access";
import { localFontAction } from "../local-fonts/choices";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import type {
  ClassicEditorGlobalSettingsPanelState
} from "../../../preset/builtin/global-settings";
import type { ClassicFontTarget } from "../../../shell/components/font-library/model";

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
  const importedFamilies = computed(() => {
    libraryRevision.value;
    return [...(library.value?.importedFamilies ?? [])];
  });
  const latinFamily = computed(() => classicDocumentFontFamily(themeSource.value, "latin"));
  const eastAsiaFamily = computed(() => classicDocumentFontFamily(themeSource.value, "eastAsia"));
  const latinOpen = ref(false);
  const eastAsiaOpen = ref(false);
  const local = useLocalFonts(() => context.value.ownerDocument, computed(() => latinOpen.value || eastAsiaOpen.value));
  const latinItems = computed(() => classicDocumentFontOptions(themeSource.value, "latin", locale.value, importedFamilies.value,
    latinOpen.value ? local.catalog.value : undefined, library.value?.recentFamilies, local.localFirst.value));
  const eastAsiaItems = computed(() => classicDocumentFontOptions(themeSource.value, "eastAsia", locale.value, importedFamilies.value,
    eastAsiaOpen.value ? local.catalog.value : undefined, library.value?.recentFamilies, local.localFirst.value));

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
    busyTarget.value = target;
    errorMessage.value = "";
    try {
      await commitClassicFont(requestedLibrary,value,
        () => !disposed && context.value.editor === requestedContext.editor && library.value === requestedLibrary,
        () => applyClassicDocumentFont(requestedContext.editor,target,value));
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
