<script setup lang="ts">
import { flowPlaybackPreview } from "../../ui/playback/preview";
defineProps<{ /** Finite preset to illustrate. */ value: string }>();
</script>
<template>
  <svg class="qk-flow-playback__effect-preview" viewBox="0 0 64 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
    <path v-for="(part, index) of flowPlaybackPreview(value)" :key="index" :d="part.d" :opacity="part.opacity"
      :stroke="part.stroke" :fill="part.fill" :stroke-width="part.width" :stroke-dasharray="part.dash" />
  </svg>
</template>
