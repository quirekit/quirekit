<script setup lang="ts">
import { computed } from "vue";
import { QuireCheckbox, QuirePresetGallery, QuireSpace } from "@quirekit/ui/vue";
import Preview from "./preview.vue";
import type { EditorUITableStylePanelProps } from "./types";
import "./panel.css";
const props = defineProps<EditorUITableStylePanelProps>();
const emit = defineEmits<{
  /** Select an exact host style id. */ select: [value: string];
  /** Change one conditional region. */ option: [value: string, checked: boolean];
  /** Change the local application preference. */ keepFormatting: [checked: boolean];
}>();
const previews = computed(() => new Map(props.items.map(item => [item.value, item.preview])));
const choices = computed(() => props.items.map(item => ({ ...item, disabled: Boolean(props.disabled || item.disabled) })));
</script>
<template>
  <QuireSpace orientation="vertical" gap="surfaceCompact" class="qk-editor-table-styles" data-table-styles>
    <QuirePresetGallery :label="label" hide-label :items="choices" :model-value="value" :max-columns="3" min-item-width="96px" @select="emit('select', $event)">
      <template #preview="{ item }"><Preview v-if="previews.get(item.value)" :preview="previews.get(item.value)!" :label="item.label" /></template>
    </QuirePresetGallery>
    <span class="qk-editor-table-styles__heading">{{ optionsLabel }}</span>
    <div class="qk-editor-table-styles__look qk-layout-field">
      <QuireCheckbox v-for="option in options" :key="option.value" :label="option.label" :checked="option.checked" :disabled="disabled"
        @update:checked="emit('option', option.value, $event === true)" />
    </div>
    <QuireCheckbox :label="keepFormattingLabel" :checked="keepFormatting" :disabled="disabled" @update:checked="emit('keepFormatting', $event === true)" />
  </QuireSpace>
</template>
