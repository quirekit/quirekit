<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { EditorUISearchResults } from "./types";
import { editorSearchPart, editorSearchRowId, editorSearchRows, revealEditorSearchRow,
  searchRowHeight as rowHeight, searchViewportHeight as viewportHeight } from "../../controls/search/window";
import "./styles.css";

const props = defineProps<{
  /** Committed results read lazily. */ readonly results: EditorUISearchResults;
  /** Accessible list name. */ readonly label: string;
  /** Product class prefix added beside the shared classes; it also replaces the row id prefix. */ readonly legacyClassPrefix?: string | undefined;
}>();
const emit = defineEmits<{ /** Requests one match by index. */ select: [index: number] }>();

const viewport = ref<HTMLElement>();
const scrollTop = ref(0);
/** @param suffix - Result element. @returns Shared and product classes. */
const part = (suffix = "") => editorSearchPart(props.legacyClassPrefix, "-results" + suffix);
/** @param index - Result ordinal. @returns Stable active descendant id. */
const rowId = (index:number) => editorSearchRowId(props.legacyClassPrefix, index);
const visibleRows = computed(() => {
  void props.results.version;
  return editorSearchRows(props.results, scrollTop.value);
});

/** @param event - Scroll within the virtual result list. */
function handleScroll(event: Event): void { scrollTop.value = (event.target as HTMLElement).scrollTop; }
watch([viewport, () => props.results.activeIndex], ([element, index]) => {
  scrollTop.value = revealEditorSearchRow(element,index);
}, { flush: "post" });
</script>

<template>
  <div v-if="results.count > 0" ref="viewport" :class="part()" role="listbox" :aria-label="label"
    :aria-activedescendant="results.activeIndex >= 0 ? rowId(results.activeIndex) : undefined"
    :style="{ maxHeight: `${viewportHeight}px` }" @scroll="handleScroll">
    <div class="qk-layout-relative" :style="{ height: `${results.count * rowHeight}px` }">
      <button v-for="row in visibleRows" :id="rowId(row.index)" :key="row.index" type="button" role="option"
        :class="part('__row')" :aria-selected="row.index === results.activeIndex"
        :style="{ top: `${row.index * rowHeight}px`, height: `${rowHeight}px` }" @click="emit('select', row.index)">
        <template v-if="row.snippet">
          <span v-if="row.snippet.location" :class="part('__location')">{{ row.snippet.location }}</span>
          <span v-if="row.snippet.truncatedBefore">…</span>{{ row.snippet.before }}<mark>{{ row.snippet.text }}</mark>{{ row.snippet.after }}<span v-if="row.snippet.truncatedAfter">…</span>
        </template>
      </button>
    </div>
  </div>
</template>
