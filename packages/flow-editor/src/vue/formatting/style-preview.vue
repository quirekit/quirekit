<script setup lang="ts">
import { flowMarkerPath as path } from "../../ui/formatting/preview";
import type { FlowStyleOption } from "../../ui/formatting/types";
import "./styles.css";
defineProps<{
  /** Local SVG sample; it never reads canvas geometry. */ option: FlowStyleOption;
}>();
</script>

<template>
  <svg class="qk-flow-style-preview" viewBox="0 0 80 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
    <path :d="option.path" :stroke-width="option.width ?? 1.5" :stroke-dasharray="option.dashed ? '6 4' : undefined" />
    <g v-for="(marker, index) in [option.start, option.end]" :key="index" :transform="index ? 'translate(74 12) scale(-1 1)' : 'translate(6 12)'">
      <path v-if="marker" :d="path(marker)" :fill="['block', 'diamond', 'circle'].includes(marker) ? 'currentColor' : marker.endsWith('-hollow') ? 'var(--qk-color-surface-page)' : 'none'" stroke-width="1.2" />
      <circle v-if="marker?.startsWith('er-zero-')" cx="19" cy="0" r="3" fill="var(--qk-color-surface-page)" stroke-width="1.2" />
    </g>
  </svg>
</template>
