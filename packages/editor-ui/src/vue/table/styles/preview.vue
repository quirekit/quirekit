<script setup lang="ts">
import { computed } from "vue";
import { editorUITableStyleDrawing } from "./geometry";
import type { EditorUITableStylePreview } from "./types";
const props = defineProps<{
  /** Already resolved bounded sample. */ readonly preview: EditorUITableStylePreview;
  /** Accessible noninteractive image name. */ readonly label: string;
}>();
const drawing = computed(() => editorUITableStyleDrawing(props.preview));
</script>
<template>
  <svg viewBox="-2 -2 124 76" width="100%" height="100%" role="img" :aria-label="label" focusable="false" class="qk-table-style-preview">
    <rect v-for="cell in drawing.cells.filter(candidate => candidate.fill !== null)" :key="'fill-' + cell.key"
      :x="cell.x" :y="cell.y" :width="drawing.width" :height="drawing.height" :fill="cell.fill!" />
    <path v-for="cell in drawing.cells" :key="'text-' + cell.key" :d="cell.d"
      stroke="var(--qk-color-border-strong)" :stroke-width="cell.strokeWidth" stroke-linecap="round" />
    <path v-for="segment in drawing.segments" :key="segment.key" :d="segment.d" :stroke="segment.color" :stroke-width="segment.width" fill="none" data-table-preview-edge />
  </svg>
</template>
