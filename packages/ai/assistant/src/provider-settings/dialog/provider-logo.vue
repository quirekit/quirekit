<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  /** SVG markup or image URL; the label's first letter when omitted. */
  readonly logo?: string | undefined;
  /** Provider name. */
  readonly label: string;
  /** Edge length in pixels. */
  readonly size?: number | undefined;
}>();

// Markup goes through an image so plugin-supplied SVG never runs as page content.
const source = computed(() => props.logo === undefined || props.logo === "" ? undefined
  : props.logo.trimStart().startsWith("<svg") ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(props.logo)}` : props.logo);
const initial = computed(() => Array.from(props.label.trim())[0]?.toUpperCase() ?? "?");
</script>

<template>
  <img v-if="source" class="qk-ai-provider-logo" :src="source" alt="" :style="{ width: `${size ?? 20}px`, height: `${size ?? 20}px` }" />
  <span v-else class="qk-ai-provider-logo qk-ai-provider-logo--initial" aria-hidden="true" :style="{ width: `${size ?? 20}px`, height: `${size ?? 20}px` }">{{ initial }}</span>
</template>

<style scoped>
.qk-ai-provider-logo { flex: none; display: block; }
.qk-ai-provider-logo--initial { display: grid; place-items: center; border-radius: 6px; background: var(--qk-color-surface-subtle);
  color: var(--qk-color-text-secondary); font-size: 11px; font-weight: 600; }
</style>
