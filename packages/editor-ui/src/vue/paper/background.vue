<script setup lang="ts">
import { QuirePresetGallery, QuireButton, QuireColorPicker } from "@quirekit/ui/vue";

defineProps<{
  /** Current background, null when unpainted. */
  current: string | null;
  /** Product-supported presets in display order. */
  items: readonly { value: string; label: string }[];
  /** Localized palette name. */
  label: string;
  /** Clear action. */
  clearLabel: string;
  /** Custom picker name. */
  customLabel: string;
  /** Custom color confirmation. */
  applyLabel: string;
}>();
const draft = defineModel<string>({ required: true });
const emit = defineEmits<{ select: [color: string | null]; apply: [] }>();
</script>

<template>
  <div>
    <QuirePresetGallery :label="label" :items="items" :model-value="current" :max-columns="4" min-item-width="56px"
      @select="emit('select', $event)">
      <template #preview="{ item }"><span class="qk-editor-background-swatch" :style="{ backgroundColor: item.value }" /></template>
    </QuirePresetGallery>
    <QuireButton variant="ghost" size="sm" @click="emit('select', null)">{{ clearLabel }}</QuireButton>
    <section class="qk-editor-background-custom">
      <strong>{{ customLabel }}</strong>
      <QuireColorPicker v-model="draft" :label="customLabel" :show-alpha="false" :input-formats="['hex']" :allow-reset="false" size="sm" />
      <QuireButton color="primary" variant="solid" size="sm" @click="emit('apply')">{{ applyLabel }}</QuireButton>
    </section>
  </div>
</template>
