<script setup lang="ts">
import { QuireIcon, QuireIconButton, QuireTaskPanel } from "@quirekit/ui/vue";
defineProps<{
  /** Whether the editor needs a single overflow trigger. */ compact: boolean;
  /** Localized trigger label. */ title: string;
}>();
</script>
<template>
  <QuireTaskPanel v-if="compact" :title="title" presentation="bottom">
    <template #trigger><QuireIconButton :label="title"><QuireIcon name="moreHorizontal" /></QuireIconButton></template>
    <div class="qk-layout-row"><slot /></div>
  </QuireTaskPanel>
  <slot v-else />
</template>
