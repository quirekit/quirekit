<script setup lang="ts">
import { QuireBadge, QuireTabs } from "@quirekit/ui/vue";
import type { editorFontHubNavigation } from "../../controls/fonts/navigation";

defineProps<{
  /** Ordered localized labels and current library counts. */
  navigation: ReturnType<typeof editorFontHubNavigation>;
}>();
const view = defineModel<string>();
</script>

<template>
  <div class="qk-font-hub">
    <QuireTabs
      v-model="view"
      class="qk-font-hub__tabs"
      :label="navigation.title"
      :items="navigation.tabs"
      content-padding="none"
      lazy-mount
    >
      <template #trigger="{ item }">
        <span class="qk-font-hub__tab-label">
          {{ item.label }}
          <QuireBadge
            v-if="navigation.count(item.value) !== undefined"
            color="neutral"
            variant="soft"
            size="xs"
            :count="navigation.count(item.value) ?? 0"
            :show-zero="true"
            :label="`${navigation.count(item.value) ?? 0}`"
          />
        </span>
      </template>
      <template #content="{ item }">
        <section class="qk-font-hub__panel" :class="{ 'qk-font-hub__panel--scroll': item.value === 'sources' }" :aria-label="item.label">
          <slot :item="item" />
        </section>
      </template>
    </QuireTabs>
  </div>
</template>
