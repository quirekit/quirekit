<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  /** Projected paper margins in preview pixels, in CSS shorthand order. */
  readonly insets: readonly [number, number] | readonly [number, number, number, number];
}>();

// Preserve a visible paper rim even for borderless document presets.
const padding = computed(() => props.insets.map(value => `${Math.max(3, value)}px`).join(" "));
</script>

<template>
  <span class="qk-editor-margin-preview" aria-hidden="true" :style="{ padding }" />
</template>
