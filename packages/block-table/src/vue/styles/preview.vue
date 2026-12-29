<script setup lang="ts">
import { blockTablePreviewCells } from "../../styles/gallery";
import { computed } from "vue";
import type { WordTableStylePreview } from "@quirekit/classic-table-model";

const props = defineProps<{ preview: WordTableStylePreview; label: string }>();
const cells = computed(() => blockTablePreviewCells(props.preview));
</script>
<template>
  <svg viewBox="-2 -2 100 68" role="img" :aria-label="label" focusable="false" class="qk-layout-preview">
    <g v-for="cell in cells" :key="`${cell.row}:${cell.column}`">
      <rect :x="cell.x" :y="cell.y" width="32" height="16" :fill="cell.fill ? 'var(--qk-color-surface-subtle)' : 'none'" />
      <path :d="`M${cell.x + 7} ${cell.y + 8}h18`" stroke="var(--qk-color-text-tertiary)" :stroke-width="cell.bold ? 2.5 : 1.25" stroke-linecap="round" />
      <path v-for="path in cell.edges" :key="path" :d="path" stroke="var(--qk-color-border-strong)" stroke-width="0.75" fill="none" />
    </g>
  </svg>
</template>
