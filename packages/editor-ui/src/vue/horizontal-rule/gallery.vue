<script setup lang="ts">
import { computed } from "vue";
import { QuireListbox } from "@quirekit/ui/vue";
import { horizontalRulePresets } from "@quirekit/extension-authoring";
import "./gallery.css";

const props = defineProps<{
  /** Accessible gallery name. */ label: string;
  /** Visible preset names by preset id. */ labels: Readonly<Record<string, string>>;
  /** Whether insertion is unavailable. */ disabled?: boolean;
}>();
const emit = defineEmits<{ /** Chosen preset id. */ select: [id: string] }>();
const items = computed(() => horizontalRulePresets.map(preset => ({ value: preset.id, label: props.labels[preset.id] ?? preset.label })));
/** @param id - Preset id. @returns Its style. */
const style = (id: string) => horizontalRulePresets.find(preset => preset.id === id)?.style;
</script>

<template>
  <QuireListbox :label="label" hide-label :items="items" :disabled="disabled" class="qk-editor-horizontal-rule-gallery" @select="emit('select', $event)">
    <template #item="{ item }">
      <span class="qk-editor-horizontal-rule-label">{{ item.label }}</span>
      <span class="qk-editor-horizontal-rule-preview" :data-variant="style(item.value)?.variant" aria-hidden="true"
        :style="{ '--qk-horizontal-rule-thickness': `${Math.max(1, (style(item.value)?.thicknessPt ?? 1) * 96 / 72)}px` }" />
    </template>
  </QuireListbox>
</template>
