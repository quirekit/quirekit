<script setup lang="ts">
import { computed } from "vue";
import { QuireListbox } from "@quirekit/ui/vue";
import { horizontalRulePresets } from "@quirekit/extension-authoring";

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

<style>
/* Same gallery as Classic's horizontal-rule presets. */
.qk-editor-horizontal-rule-gallery { width: 252px; max-width: 100%; }
.qk-editor-horizontal-rule-label { flex: 0 0 7.5em; white-space: nowrap; }
.qk-editor-horizontal-rule-preview { position: relative; display: block; flex: 1; min-width: 0; height: 12px; color: var(--qk-color-text-secondary); }
.qk-editor-horizontal-rule-preview::before, .qk-editor-horizontal-rule-preview::after { position: absolute; top: 50%; right: 0; left: 0; box-sizing: border-box;
  border-top: var(--qk-horizontal-rule-thickness) solid currentColor; content: ""; transform: translateY(-50%); }
.qk-editor-horizontal-rule-preview[data-variant="double"]::before { top: 34%; border-top-width: 1px; }
.qk-editor-horizontal-rule-preview[data-variant="double"]::after { top: 66%; border-top-width: 1px; }
.qk-editor-horizontal-rule-preview[data-variant="dotted"]::before { border-top-style: dotted; }
.qk-editor-horizontal-rule-preview[data-variant="dashed"]::before { border-top-style: dashed; }
.qk-editor-horizontal-rule-preview:not([data-variant="double"])::after { display: none; }
.qk-editor-horizontal-rule-preview[data-variant="shaded"]::before { height: var(--qk-horizontal-rule-thickness); border: 0; background: currentColor;
  box-shadow: inset 0 1px rgb(255 255 255 / 55%), inset 0 -1px rgb(0 0 0 / 35%); }
</style>
