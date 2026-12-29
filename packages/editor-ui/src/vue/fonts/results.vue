<script setup lang="ts">
import { QuireSeparator, QuireTypography } from "@quirekit/ui/vue";

defineProps<{
  /** Accessible title of the search results. */
  label: string;
}>();
</script>

<template>
  <section class="qk-font-hub__catalog" :aria-label="label">
    <header class="qk-font-hub__result-heading">
      <QuireTypography variant="helper"><slot name="summary" /></QuireTypography>
      <div class="qk-font-hub__result-actions"><slot name="actions" /></div>
    </header>
    <slot name="preview" />
    <QuireSeparator decorative />
    <slot />
  </section>
</template>
