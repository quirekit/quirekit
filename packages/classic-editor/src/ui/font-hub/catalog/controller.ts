import { computed, onScopeDispose, ref, shallowRef } from "vue";
import { createEditorFontCatalog, resolveEditorFontPage } from "@quirekit/editor-ui/controls";
import type { ClassicEditorWebFontFamily } from "@classic/types";
import type { UseClassicFontCatalogOptions } from "./types";

/**
 * @param options - Reactive library, source, recommendations, and filters.
 * @returns Vue bindings for the host's font catalog session.
 */
export function useClassicFontCatalog(options: UseClassicFontCatalogOptions) {
  const query = ref("");
  const catalog = createEditorFontCatalog<ClassicEditorWebFontFamily>();
  const state = shallowRef(catalog.snapshot());
  const unsubscribe = catalog.subscribe(() => { state.value = catalog.snapshot(); });
  onScopeDispose(() => {
    unsubscribe();
    catalog.invalidate();
  });
  const result = computed(() => resolveEditorFontPage(state.value, options.curatedResults.value));

  /** @returns Completion of the submitted query, independent of later edits to the draft. */
  function searchFonts(): Promise<void> {
    return catalog.search(options.library.value, options.selectedSource.value?.id, query.value, options.selectedSubsets.value);
  }

  return {
    changePage: catalog.changePage,
    displayedResults: computed(() => result.value.visible),
    hasSearched: computed(() => state.value.searched),
    page: computed(() => result.value.page),
    pageCount: computed(() => result.value.pages),
    query,
    submittedQuery: computed(() => state.value.query),
    error: computed(() => state.value.error),
    totalIsExact: computed(() => state.value.exact),
    invalidate: catalog.invalidate,
    resetResults: catalog.reset,
    searchFonts,
    searching: computed(() => state.value.pending),
    totalResultCount: computed(() => result.value.total)
  };
}
