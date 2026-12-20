<script setup lang="ts">
import { displayIllustrations } from "../../components/display/illustrations";
import type { QuireKitEmptyStateScene } from "../../components/empty-state";

/** Decorative artwork selected independently from host text and actions. */
interface Props {
  /** The reusable visual motif to render on the shared canvas. */
  readonly scene: QuireKitEmptyStateScene;
}

defineProps<Props>();
</script>

<template>
  <svg class="qk-empty-state__art" :data-illustration="scene" viewBox="0 0 160 104" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <ellipse cx="80" cy="93" rx="55" ry="5" fill="var(--qk-color-surface-subtle)" />
    <g stroke="var(--qk-color-border-default)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <g>
        <component :is="tag" v-for="([tag, attributes], index) in displayIllustrations[scene]" :key="index" v-bind="attributes" />
      </g>
    </g>
  </svg>
</template>
