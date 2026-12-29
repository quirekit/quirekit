<script setup lang="ts">
import { computed } from "vue";
import type { UnderlineStyle } from "@quirekit/extension-underline";
import { QuireListbox } from "@quirekit/ui/vue";
import { editorUnderlineGallery } from "../../formatting/underline";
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
const gallery = computed(() => editorUnderlineGallery(props.locale, props.styles));
</script>
<template>
  <QuireListbox :label="gallery.label" hide-label :items="gallery.items" :model-value="[...modelValue]" :disabled="disabled"
    layout="grid" :column-count="4" content-class="qk-editor-underline-gallery" @select="$emit('select', $event)">
    <template #item="{ item }"><span class="qk-editor-underline-gallery__choice" :title="item.label"><Preview :value="item.value" /></span></template>
  </QuireListbox>
</template>
