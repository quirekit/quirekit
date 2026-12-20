<script setup lang="ts">
import { QuireIcon, QuireInput, QuireMenuItem, QuireToolbar, QuireToolbarAction } from "@quirekit/ui/vue";
import type { EditorUIBlockEntry } from "./types";
import "./styles.css";

const props = defineProps<{
  /** Quick entries: a five-column icon grid without a query, a list while searching. */ readonly entries: readonly EditorUIBlockEntry[];
  /** Whether labels are English. */ readonly english?: boolean;
  /** Whether nothing matches, including host groups. */ readonly empty: boolean;
}>();
const query = defineModel<string>("query", { required: true });
const emit = defineEmits<{ /** One chosen entry. */ select: [value: string] }>();
/** @param zh - Chinese label. @param en - English label. @returns Active label. */
const text = (zh: string, en: string): string => props.english ? en : zh;
/** @param event - Search navigation; editing keys remain inside the field. */
function navigateSearch(event: KeyboardEvent): void {
  if (event.key === "Escape") return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp" || (event.key === "ArrowLeft" && !query.value)) {
    (event.currentTarget as HTMLElement).closest<HTMLElement>('[role="menu"]')?.focus({ preventScroll: true });
    return;
  }
  event.stopPropagation();
}
</script>

<template>
  <div class="qk-block-insert-search" @keydown="navigateSearch">
    <QuireInput v-model="query" size="sm" width="100%" type="search" clearable
      :aria-label="text('搜索插入内容', 'Search insert content')" :placeholder="text('搜索内容', 'Search content')">
      <template #leading><QuireIcon name="search" /></template>
    </QuireInput>
  </div>
  <QuireToolbar v-if="entries.length && !query.trim()" class="qk-block-insert-shortcuts"
    :label="text('正文与列表', 'Text and lists')" align="start" overflow="visible" preserve-focus data-block-insert-types>
    <div class="qk-block-insert-shortcut-grid qk-layout-field-tight">
      <QuireToolbarAction v-for="entry in entries" :key="entry.value" :label="entry.label" :disabled="entry.disabled ?? false"
        v-bind="entry.icon ? {} : { text: entry.label }" @activate="emit('select', entry.value)">
        <template v-if="entry.icon" #default><QuireIcon :name="entry.icon" /></template>
      </QuireToolbarAction>
    </div>
  </QuireToolbar>
  <template v-else>
    <QuireMenuItem v-for="entry in entries" :key="entry.value" :value="entry.value" :disabled="entry.disabled ?? false" :close-on-select="false" @select="emit('select', entry.value)">
      <template #leading><QuireIcon :name="entry.icon" /></template>{{ entry.label }}
    </QuireMenuItem>
  </template>
  <slot />
  <p v-if="empty" class="qk-block-insert-feedback qk-layout-caption" role="status">{{ text('没有匹配的内容', 'No matching content') }}</p>
</template>
