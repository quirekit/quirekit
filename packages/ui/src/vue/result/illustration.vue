<script setup lang="ts">
import { displayIllustrations } from "../../components/display/illustrations";
import type { QuireKitResultStatus } from '../../components/result/types';

defineProps<{ /** Result meaning, supplied by the host component. */ readonly status: QuireKitResultStatus }>();
</script>

<template>
  <svg class="qk-result__art" :data-illustration="status" viewBox="0 0 160 104" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <ellipse cx="80" cy="93" rx="55" ry="5" fill="var(--qk-color-surface-subtle)" />
    <g stroke="var(--qk-color-border-default)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <g>
        <component :is="tag" v-for="([tag, attributes], index) in displayIllustrations[status]" :key="index" v-bind="attributes" />
      </g>
    </g>
  </svg>
</template>
