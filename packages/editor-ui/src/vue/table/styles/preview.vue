<script setup lang="ts">
import { computed } from "vue";
import { createEditorUITableStyleSegments } from "./geometry";
import type { EditorUITableStylePreview } from "./types";
const props = defineProps<{
  /** Already resolved bounded sample. */ readonly preview: EditorUITableStylePreview;
  /** Accessible noninteractive image name. */ readonly label: string;
}>();
const width = computed(() => 120 / props.preview.columns), height = computed(() => 72 / props.preview.rows);
const segments = computed(() => createEditorUITableStyleSegments(props.preview));
</script>
<template>
  <svg viewBox="-2 -2 124 76" width="100%" height="100%" role="img" :aria-label="label" focusable="false" class="qk-table-style-preview">
    <rect v-for="cell in preview.cells.filter(candidate => candidate.fill !== null)" :key="`fill-${cell.row}-${cell.column}`"
      :x="cell.column * width" :y="cell.row * height" :width="width" :height="height" :fill="cell.fill!" />
    <path v-for="cell in preview.cells" :key="`text-${cell.row}-${cell.column}`"
      :d="`M ${cell.column * width + 4} ${cell.row * height + height / 2} h ${width - 10}`"
      stroke="var(--qk-color-border-strong)" :stroke-width="cell.bold ? 3 : 1.5" stroke-linecap="round" />
    <path v-for="segment in segments" :key="segment.key" :d="segment.d" :stroke="segment.color" :stroke-width="segment.width" fill="none" data-table-preview-edge />
  </svg>
</template>
