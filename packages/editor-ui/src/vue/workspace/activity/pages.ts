import type { ActivityFilter } from "@quirekit/edit-history";
import { computed, onBeforeUnmount, shallowRef, watch, type Ref } from "vue";
import { createEditorActivityPages } from "../../../activity/pages";
import type { EditorUIActivitySource } from "../../../activity/types";

/**
 * @param source - Stable per document, viewer and store.
 * @param filter - Query shared by history pages and live updates.
 * @returns The current listing and its guarded pagination actions.
 */
export function useActivityPages(source: Readonly<Ref<EditorUIActivitySource>>, filter: Readonly<Ref<ActivityFilter>>) {
  const pages = createEditorActivityPages();
  const state = shallowRef(pages.getSnapshot());
  const stop = pages.subscribe(() => { state.value = pages.getSnapshot(); });
  watch([source, filter], ([owner, query]) => pages.activate(owner, query), { immediate: true });
  onBeforeUnmount(() => { stop(); pages.disconnect(); });
  return {
    events: computed(() => state.value.events), actors: computed(() => state.value.actors),
    cursor: computed(() => state.value.cursor), loading: computed(() => state.value.loading),
    failed: computed(() => state.value.failed), load: pages.load,
  };
}
