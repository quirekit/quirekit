<script setup lang="ts">
import { computed } from "vue";
import { QuireToggleGroup } from "@quirekit/ui/vue";
import type { SourceBlockControls } from "@quirekit/msfe-core";
import { mdBlockPalette, applyMdBlockColor } from "../../../workspace/blocks/palette";
import type { MdHighlightAttributes } from "../../../highlight/types";
import type { MdEditorLocale } from "../../types";
import { blockLabels } from "../labels";
import "./palettes.css";
const props = defineProps<{
  /** Exact captured highlight block. */ controls: SourceBlockControls;
  /** Effective attributes read from its opening line. */ current: MdHighlightAttributes;
  /** Product language. */ locale: MdEditorLocale;
}>();
const emit = defineEmits<{ /** Successful color change. */ close: [] }>();
const text = computed(() => blockLabels(props.locale));
const palette = computed(() => mdBlockPalette(props.locale));
/** @param field - Palette field. @param value - Selected swatch. */
function apply(field: "text" | "color", value: string): void {
  if (applyMdBlockColor(props.controls, field, value)) { emit("close"); props.controls.focus(); }
}
</script>
<template>
  <div class="md-highlight-colors qk-layout-field" data-qk-prose-highlight-colors @keydown.stop>
    <p class="md-highlight-colors__title qk-layout-caption">{{ text.surface }}</p>
    <QuireToggleGroup :label="text.surface" :items="palette.surfaces" :model-value="[current.color]" :deselectable="false" :columns="6" size="sm"
      @update:model-value="$event[0] && apply('color', $event[0])">
      <template #item="{ item }"><span class="qk-prose-highlight-swatch md-highlight-colors__surface" :data-qk-prose-highlight="item.value" /></template>
    </QuireToggleGroup>
    <p class="md-highlight-colors__title qk-layout-caption">{{ text.ink }}</p>
    <QuireToggleGroup :label="text.ink" :items="palette.inks" :model-value="[current.text ?? 'default']" :deselectable="false" :columns="7" size="sm"
      @update:model-value="$event[0] && apply('text', $event[0])">
      <template #item="{ item }"><span class="qk-prose-highlight-swatch md-highlight-colors__ink" :data-qk-prose-highlight-text="item.value === 'default' ? undefined : item.value">A</span></template>
    </QuireToggleGroup>
  </div>
</template>
