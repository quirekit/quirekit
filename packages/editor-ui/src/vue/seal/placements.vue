<script setup lang="ts">
import type { EditorSealPlacementListItem } from "./types";

defineProps<{
  /** Pending placements visible in the current document. */ items: readonly EditorSealPlacementListItem[];
  /** Selected placement in the document and the list. */ selected?: string | undefined;
  /** Describes the list when it has no current placements. */ empty: string;
  /** Whether a write blocks selecting another placement. */ disabled?: boolean | undefined;
}>();
const emit = defineEmits<{ /** Selects a placement and locates it when possible. */ pick: [id: string] }>();
defineSlots<{ /** Controls for this specific placement. */ actions?(props: { item: EditorSealPlacementListItem }): unknown }>();
</script>

<template>
  <section class="qk-editor-seal-placements">
    <h3>待签章位</h3>
    <p v-if="!items.length">{{ empty }}</p>
    <ul v-else aria-label="待签章位">
      <li v-for="item in items" :key="item.id" :data-selected="selected === item.id ? '' : undefined">
        <button type="button" :aria-pressed="selected === item.id" :disabled="disabled" @click="emit('pick', item.id)">
          <span>{{ item.name }}</span>
          <small v-if="item.detail">{{ item.detail }}</small>
        </button>
        <slot name="actions" :item="item" />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.qk-editor-seal-placements { display: grid; gap: 8px; }
.qk-editor-seal-placements h3 { margin: 0; font-size: 13px; font-weight: 600; }
.qk-editor-seal-placements p { margin: 0; color: var(--qk-color-text-secondary); font-size: 12px; line-height: 1.6; }
.qk-editor-seal-placements ul { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
.qk-editor-seal-placements li { display: flex; align-items: center; gap: 4px; padding-inline-end: 4px; border: 1px solid var(--qk-color-border-subtle); border-radius: var(--qk-radius-control); }
.qk-editor-seal-placements li[data-selected] { border-color: var(--qk-color-action-primary); }
.qk-editor-seal-placements li > button { display: grid; flex: 1; min-width: 0; padding: 6px 8px; border: 0; background: transparent; color: inherit; font: inherit; font-size: 12px; text-align: start; overflow-wrap: anywhere; cursor: pointer; }
.qk-editor-seal-placements li > button:disabled { cursor: default; }
.qk-editor-seal-placements small { color: var(--qk-color-text-secondary); font-size: inherit; }
</style>
