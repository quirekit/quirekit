<script setup lang="ts">
import { computed } from "vue";
import type { UnderlineStyle } from "@quirekit/extension-underline";
import { QuireListbox } from "@quirekit/ui/vue";
import { editorUnderlineStyleLabel, editorUnderlineStyleLabels } from "../../formatting/underline-copy";
import Preview from "./preview.vue";
import "./gallery.css";
const props = defineProps<{
  /** Product language shared with the toolbar and inspector. */
  locale: string;
  /** Uniform selected style; empty when the selection contains mixed styles. */
  modelValue: readonly string[];
  /** Styles supported by the consuming renderer; omitted for the complete native gallery. */
  styles?: readonly UnderlineStyle[];
  /** Whether the document currently accepts formatting. */
  disabled?: boolean;
}>();
defineEmits<{
  /** Explicit activation of a native underline style. */
  select: [value: string];
}>();
// Label keys follow the canonical order, so the gallery needs no editor extension at runtime.
const items = computed(() => (props.styles ?? Object.keys(editorUnderlineStyleLabels) as UnderlineStyle[]).map(value => ({ value, label: editorUnderlineStyleLabel(props.locale, value) })));
</script>
<template>
  <QuireListbox :label="locale === 'zh-CN' ? '下划线' : 'Underline'" hide-label :items="items" :model-value="[...modelValue]" :disabled="disabled"
    layout="grid" :column-count="4" content-class="qk-editor-underline-gallery" @select="$emit('select', $event)">
    <template #item="{ item }"><span class="qk-editor-underline-gallery__choice" :title="item.label"><Preview :value="item.value" /></span></template>
  </QuireListbox>
</template>
