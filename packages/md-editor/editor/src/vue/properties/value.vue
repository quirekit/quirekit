<script setup lang="ts">
import { computed, ref, watchPostEffect } from "vue";
import { mdPropertyValue, watchMdPropertyOverflow } from "../../workspace/properties/presentation";
import { QuireTag } from "@quirekit/ui/vue";
import type { MdDocumentPropertyValueProps } from "./types";
const props = defineProps<MdDocumentPropertyValueProps>();
const emit = defineEmits<{ overflow: [value: boolean] }>();
const root = ref<HTMLElement>();
const preview = computed(() => mdPropertyValue(props.entry, props.expanded, props.english));
watchPostEffect(cleanup => {
  if (root.value && !props.expanded) cleanup(watchMdPropertyOverflow(root.value, props.entry, value => emit("overflow", value)));
});
</script>
<template>
  <span ref="root" class="md-properties__value-content">
  <span v-if="preview.items" class="md-properties__tags">
    <QuireTag v-for="(value, index) in preview.items" :key="index" size="sm" :truncate="!expanded" :max-width="expanded ? '100%' : '18ch'"><span data-property-truncation class="md-properties__tag-text" :title="String(value)">{{ String(value) }}</span></QuireTag>
    <span v-if="preview.more" class="md-properties__muted">+{{ preview.more }}</span>
    <span v-if="!preview.items.length" class="md-properties__muted">{{ preview.emptyList }}</span>
  </span>
  <QuireTag v-else-if="typeof entry.value === 'boolean'" size="sm" :color="entry.value ? 'success' : 'neutral'" :icon="entry.value ? 'check' : 'minus'">
    {{ entry.value ? 'true' : 'false' }}
  </QuireTag>
  <span v-else data-property-truncation class="md-properties__text" :class="{ 'md-properties__text--collapsed': !expanded, 'md-properties__muted': preview.muted }">{{ preview.text }}</span>
  </span>
</template>
