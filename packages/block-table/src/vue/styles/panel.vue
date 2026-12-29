<script setup lang="ts">
import { computed } from "vue";
import { useBlockLocale } from "@quirekit/block-editor/vue";
import { QuireCheckbox, QuirePresetGallery, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { blockTableGallery } from "../../styles/gallery";
import { blockTableStyleChoices } from "../../styles/presets";
import { applyBlockTableStyle } from "../../styles/commands";
import type { BlockTableHeading, BlockTableStyle } from "../../styles/types";
import type { BlockTableToolbarContext } from "../../ui/types";
import Preview from "./preview.vue";

const props = defineProps<{ scope: QuireKitToolbarRendererScope }>();
const { t } = useBlockLocale();
const context = computed(() => props.scope.context as BlockTableToolbarContext);
const gallery = computed(() => blockTableGallery(context.value.editor,context.value.target));
const items = computed(() => blockTableStyleChoices.map(item => ({ value: item.value, label: t(item.label) })));
/** @param value - Selected preset key. */
function apply(value: string): void {
  const { editor, target } = context.value;
  if (applyBlockTableStyle(editor, target, value as BlockTableStyle)) { props.scope.setExpanded(false); editor.commands.focus(); }
}
/** @param key - Position-based emphasis. @param checked - Requested switch state. */
function heading(key: BlockTableHeading, checked: boolean): void {
  context.value.heading(key, checked);
}
</script>
<template>
  <div data-block-table-style-panel class="qk-layout-panel qk-layout-picker">
    <QuirePresetGallery :label="t('表格样式')" hide-label :items="items" :model-value="gallery.selected" :max-columns="3" min-item-width="88px" @select="apply">
      <template #preview="{ item }"><Preview :preview="gallery.previews.get(item.value as BlockTableStyle)!" :label="item.label" /></template>
    </QuirePresetGallery>
    <div class="qk-layout-picker-footer">
      <QuireCheckbox :label="t('表头行')" :checked="gallery.look.firstRow" @update:checked="heading('firstRow', $event === true)" />
      <QuireCheckbox :label="t('标题列')" :checked="gallery.look.firstColumn" @update:checked="heading('firstColumn', $event === true)" />
    </div>
  </div>
</template>
