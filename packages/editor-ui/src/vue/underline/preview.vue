<script setup lang="ts">
import { computed } from "vue";
import { editorUnderlineSample } from "../../formatting/underline";
const props = defineProps<{
  /** Standard underline token illustrated by this sample. */
  value: string;
  /** Part of the sample to show; the whole one when absent. */
  viewBox?: string;
}>();
const sample = computed(() => editorUnderlineSample(props.value));
</script>
<template>
  <svg :viewBox="viewBox ?? '0 0 72 20'" class="qk-editor-underline-sample" aria-hidden="true">
    <text v-if="!sample.lines.length" x="36" y="14" text-anchor="middle" fill="currentColor" font-size="12">—</text>
    <path v-for="y in sample.lines" :key="y" :transform="`translate(0, ${y})`" fill="none" stroke="currentColor"
      vector-effect="non-scaling-stroke" :stroke-width="sample.width" :d="sample.path" :stroke-dasharray="sample.dash"/>
  </svg>
</template>
