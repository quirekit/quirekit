<script setup lang="ts">
import { QuireSkeleton } from "@quirekit/ui/vue";

defineProps<{
  /** Accessible status announced while the page area waits for its first layout. */
  readonly label: string;
  /** Interface zoom in percent, so the placeholder page matches the page that replaces it. */
  readonly zoom: number;
}>();

/** Widths of the placeholder body lines, varied like real paragraphs. */
const lines = ["100%", "96%", "100%", "62%", "", "100%", "92%", "100%", "98%", "48%", "", "100%", "94%", "70%"];
</script>

<template>
  <div class="qk-classic-editor__document-loading" role="status" :aria-label="label">
    <div class="qk-classic-editor__document-loading-page" :style="{ '--qk-classic-loading-zoom': zoom / 100 }" aria-hidden="true">
      <QuireSkeleton width="44%" height="24px" />
      <template v-for="(width, index) in lines" :key="index">
        <span v-if="width === ''" class="qk-classic-editor__document-loading-gap" />
        <QuireSkeleton v-else :width="width" />
      </template>
    </div>
  </div>
</template>
