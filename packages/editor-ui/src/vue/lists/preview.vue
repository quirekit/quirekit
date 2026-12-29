<script setup lang="ts">
import { computed } from "vue";
import { projectListPreview } from "../../formatting/lists/gallery";
import type { EditorListPreviewLine } from "../../formatting/lists/types";
const props = defineProps<{
  /** Resolved marker samples, independent of document geometry. */
  readonly lines: readonly EditorListPreviewLine[];
  /** Accessible thumbnail name. */
  readonly label: string;
}>();
const preview = computed(() => projectListPreview(props.lines));
</script>
<template>
  <svg viewBox="0 0 120 90" width="100%" height="100%" role="img" :aria-label="label" focusable="false">
    <g v-for="(line, index) in preview" :key="index" :transform="line.transform">
      <text y="4" fill="currentColor" font-size="14">{{ line.marker }}</text>
      <path :d="line.path" stroke="var(--qk-color-border-strong)" stroke-width="2" stroke-linecap="round" />
    </g>
  </svg>
</template>
