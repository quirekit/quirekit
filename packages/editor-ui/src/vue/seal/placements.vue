<script setup lang="ts">
import { computed } from "vue";
import { QuireListbox } from "@quirekit/ui/vue";
import type { EditorSealPlacementListItem } from "./types";
import "./styles.css";

const props = defineProps<{
  /** Language of the built-in labels. Defaults to Chinese. */ locale?: string | undefined;
  /** Pending placements visible in the current document. */ items: readonly EditorSealPlacementListItem[];
  /** Selected placement in the document and the list. */ selected?: string | undefined;
  /** Describes the list when it has no current placements. */ empty: string;
  /** Whether a write blocks selecting another placement. */ disabled?: boolean | undefined;
}>();
const emit = defineEmits<{ /** Selects a placement and locates it when possible. */ pick: [id: string] }>();
defineSlots<{ /** Controls for the selected placement, shown below the list. */ actions?(props: { item: EditorSealPlacementListItem }): unknown }>();
const options = computed(() => props.items.map(item => ({ value: item.id, label: item.name, ...(item.detail && { description: item.detail }) })));
const current = computed(() => props.items.find(item => item.id === props.selected));
</script>

<template>
  <section class="qk-editor-seal-placements qk-layout-stack">
    <QuireListbox :label="locale === 'en' ? 'Pending placements' : '待签章位'" :items="options" :model-value="selected ? [selected] : []" :disabled="disabled" density="compact"
      @select="emit('pick', $event)">
      <template #empty><p class="qk-editor-seal-placements__empty">{{ empty }}</p></template>
    </QuireListbox>
    <div v-if="current && $slots.actions" class="qk-editor-seal-placements__actions qk-layout-field-tight">
      <slot name="actions" :item="current" />
    </div>
  </section>
</template>
