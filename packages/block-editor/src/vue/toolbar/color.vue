<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, shallowRef, watch } from "vue";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { EditorUIColorButton } from "@quirekit/editor-ui/vue";
import type { BlockToolbarProps } from "../types";
import { blockPickerColor, createBlockPalette, initialBlockPalette } from "../../ui/toolbar/fields";

const { t } = useBlockLocale();

const props = defineProps<{ /** Public Toolbar renderer and shared formatting projection. */ scope: QuireKitToolbarRendererScope }>();
const context = computed(() => props.scope.context as BlockToolbarProps);
const background = computed(() => props.scope.item.value === "background");
const value = computed(() => background.value ? context.value.format.background : context.value.format.color);
const state = shallowRef(initialBlockPalette());
const color = computed(() => state.value.draft ?? blockPickerColor(value.value,background.value));
const palette = createBlockPalette(context.value.editor,background.value, next => { state.value = next; });
watch(() => props.scope.expanded, palette.setOpen,{ immediate:true });
</script>
<template>
 <EditorUIColorButton :scope="scope" :disclosure-label="t('{label}选项', { label: scope.item.label })" :color="color" :reset-active="value === ''" :recent-colors="state.recent"
  :picker-props="{ resetLabel: background ? t('无高亮') : t('默认颜色') }" @action="palette.repeat(color)" @preview="palette.preview" @commit="palette.commit" @reset="palette.commit(null)" />
</template>
