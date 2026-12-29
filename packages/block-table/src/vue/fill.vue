<script setup lang="ts">
import { commitBlockTableFill } from "../ui/tools";
import { useBlockLocale } from "@quirekit/block-editor/vue";
import { computed, ref } from "vue";
import { QuireColorPicker, QuireIcon, QuireToolbarColorPickerDisclosure, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { BlockTableToolbarContext } from "../ui/types";

const { t } = useBlockLocale();
const props = defineProps<{ scope: QuireKitToolbarRendererScope }>();
const context = computed(() => props.scope.context as BlockTableToolbarContext);
const draft = ref("#DBEAFE"), recent = ref<string[]>([]);
/** @param color - Explicit opaque hex value from the shared palette, or null for no fill. */
function apply(color: string | null): void {
  recent.value = commitBlockTableFill(context.value, recent.value, color);
}
</script>
<template>
  <QuireColorPicker v-model="draft" :label="t('单元格底色')" :open="scope.expanded" :show-alpha="false" :recent-colors="recent" :reset-label="t('无底色')"
    @update:open="scope.setExpanded($event === true)" @commit="apply" @reset="apply(null)">
    <template #trigger><QuireToolbarColorPickerDisclosure :label="t('单元格底色')"><QuireIcon name="fillColor" :accent-color="draft" /></QuireToolbarColorPickerDisclosure></template>
  </QuireColorPicker>
</template>
