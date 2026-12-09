<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { EditorUISearchResults } from "./types";

const props = defineProps<{
  /** Committed results read lazily. */ readonly results: EditorUISearchResults;
  /** Accessible list name. */ readonly label: string;
  /** Product class prefix added beside the shared classes; it also replaces the row id prefix. */ readonly legacyClassPrefix?: string | undefined;
}>();
const emit = defineEmits<{ /** Requests one match by index. */ select: [index: number] }>();

/** Fixed row height in CSS pixels; windowing depends on it. */
const rowHeight = 28;
/** Rows rendered above and below the visible window. */
const overscan = 6;
/** Context characters on each side, short enough to keep the match visible in one row. */
const snippetRadius = 12;
/** Maximum list viewport height in CSS pixels. */
const viewportHeight = 320;

const viewport = ref<HTMLElement>();
/** @param suffix - Class suffix. @returns Shared class plus the product's existing class. */
const part = (suffix = ""): string => props.legacyClassPrefix ? `qk-editor-search-results${suffix} ${props.legacyClassPrefix}-results${suffix}` : `qk-editor-search-results${suffix}`;
/** @param index - Match index. @returns Row element id. */
const rowId = (index: number): string => `${props.legacyClassPrefix ?? "qk-editor-search"}-result-${index}`;
const scrollTop = ref(0);
// Only rows inside the scrolled window read snippets, so long result sets stay cheap.
const visibleRows = computed(() => {
  void props.results.version;
  const first = Math.max(0, Math.floor(scrollTop.value / rowHeight) - overscan);
  const last = Math.min(props.results.count, Math.ceil((scrollTop.value + viewportHeight) / rowHeight) + overscan);
  return Array.from({ length: Math.max(0, last - first) }, (_, offset) => ({ index: first + offset, snippet: props.results.read(first + offset, snippetRadius) }));
});

/** @param event - Scroll event of the list viewport. */
function handleScroll(event: Event): void { scrollTop.value = (event.target as HTMLElement).scrollTop; }

watch([viewport, () => props.results.activeIndex], ([element, index]) => {
  if (!element) { scrollTop.value = 0; return; }
  if (index < 0) return;
  const top = index * rowHeight;
  if (top < element.scrollTop) element.scrollTop = top;
  else if (top + rowHeight > element.scrollTop + element.clientHeight) element.scrollTop = top + rowHeight - element.clientHeight;
  scrollTop.value = element.scrollTop;
}, { flush: "post" });
</script>

<template>
  <div v-if="results.count > 0" ref="viewport" :class="part()" role="listbox" :aria-label="label"
    :aria-activedescendant="results.activeIndex >= 0 ? rowId(results.activeIndex) : undefined"
    :style="{ maxHeight: `${viewportHeight}px` }" @scroll="handleScroll">
    <div :style="{ height: `${results.count * rowHeight}px`, position: 'relative' }">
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

<style scoped>
.qk-editor-search-results { overflow-y: auto; border: 1px solid var(--qk-color-border-subtle); border-radius: var(--qk-radius-control, 6px); }
.qk-editor-search-results__row {
  position: absolute; inset-inline: 0; display: block; padding: 0 var(--qk-space-inline);
  overflow: hidden; border: 0; background: transparent; color: var(--qk-color-text-primary);
  font: inherit; font-size: var(--qk-type-helper-font-size); line-height: 28px; text-align: start;
  white-space: nowrap; text-overflow: ellipsis; cursor: pointer;
}
.qk-editor-search-results__row:hover { background: var(--qk-color-surface-hover); }
.qk-editor-search-results__row[aria-selected="true"] { background: var(--qk-color-surface-selected); }
.qk-editor-search-results__location { margin-inline-end: var(--qk-space-inline); color: var(--qk-color-text-secondary); }
.qk-editor-search-results__row mark { background: rgba(255, 196, 0, 0.35); color: inherit; }
</style>
