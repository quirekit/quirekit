<script setup lang="ts">
import { QuireButton, QuireField, QuireInputNumber, QuirePresetGallery, QuireToolbarSheetActions } from "@quirekit/ui/vue";

const props = defineProps<{
  /** Localized gallery name. */
  label: string;
  /** Host paper identities with localized dimensions. Width and height share any one unit and shape the preview. */
  items: readonly { value: string; label: string; description: string; width: number; height: number }[];
  /** Matching preset, if any. */
  active: string | null;
  /** Product form layout. */
  formClass: string;
  /** Custom dimensions in centimetres. */
  draft: Readonly<{ width: number; height: number }>;
  /** Editing can be unavailable for a chosen application scope. */
  disabled?: boolean;
  /** Product validation of the draft and its target. */
  canApply: boolean;
  /** Heading for custom dimensions. */
  heading: string;
  /** Localized width label. */
  widthLabel: string;
  /** Localized height label. */
  heightLabel: string;
  /** Localized submit label. */
  applyLabel: string;
}>();
const emit = defineEmits<{
  select: [value: string];
  change: [field: "width" | "height", centimetres: number];
  apply: [];
}>();
const fields = ["width", "height"] as const;
const format = { maximumFractionDigits: 2 };
/** @param value - Paper identity. @returns The sheet's true proportions with its longer side at 56px. */
function previewStyle(value: string) {
  const paper = props.items.find(item => item.value === value);
  if (!paper) return undefined;
  const scale = 56 / Math.max(paper.width, paper.height);
  return { width: `${Math.round(paper.width * scale)}px`, height: `${Math.round(paper.height * scale)}px` };
}
</script>

<template>
  <div class="qk-layout-list-panel">
    <slot name="header" />
    <QuirePresetGallery :label="label" :items="items" :model-value="active"
      :max-columns="2" min-item-width="112px" @select="emit('select', $event)">
      <template #preview="{ item }"><span class="qk-layout-paper-preview" :style="previewStyle(item.value)" /></template>
    </QuirePresetGallery>
    <section :class="formClass">
      <h4>{{ heading }}</h4>
      <QuireField v-for="field in fields" :key="field" :label="field === 'width' ? widthLabel : heightLabel" width="100%">
        <template #meta>cm</template>
        <template #default="{ controlProps }">
          <QuireInputNumber v-bind="controlProps" :label="field === 'width' ? widthLabel : heightLabel"
            width="100%" size="sm" :min="1" :max="200" :format-options="format" :disabled="disabled"
            :model-value="Number.isFinite(draft[field]) ? String(draft[field]) : ''"
            @value-change="emit('change', field, Number.isFinite($event.valueAsNumber) ? $event.valueAsNumber : Number.NaN)" />
        </template>
      </QuireField>
      <footer>
        <slot name="footer" />
        <QuireToolbarSheetActions>
          <QuireButton color="primary" variant="solid" size="sm" :disabled="!canApply" @click="emit('apply')">{{ applyLabel }}</QuireButton>
        </QuireToolbarSheetActions>
      </footer>
    </section>
    <slot name="status" />
  </div>
</template>
