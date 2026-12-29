<script setup lang="ts">
import { computed } from "vue";
import { providerLogo } from "./model/presentation";
import "./styles.css";

const props = defineProps<{
  /** SVG markup or image URL; the label's first letter when omitted. */
  readonly logo?: string | undefined;
  /** Provider name. */
  readonly label: string;
  /** Edge length in pixels. */
  readonly size?: number | undefined;
}>();

const image = computed(() => providerLogo(props.logo, props.label));
</script>

<template>
  <img v-if="image.source" class="qk-ai-provider-logo" :src="image.source" alt="" :style="{ width: `${size ?? 20}px`, height: `${size ?? 20}px` }" />
  <span v-else class="qk-ai-provider-logo qk-ai-provider-logo--initial" aria-hidden="true" :style="{ width: `${size ?? 20}px`, height: `${size ?? 20}px` }">{{ image.initial }}</span>
</template>
