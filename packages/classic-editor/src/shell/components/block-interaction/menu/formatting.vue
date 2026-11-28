<script setup lang="ts">
import { computed, toRef } from "vue";
import { QuireMenuSeparator } from "@quirekit/ui/vue";
import { EditorUIBlockTypeGrid } from "@quirekit/editor-ui/vue/block-rail";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import type { ClassicEditorShellModel } from "../../../types";
import type { ClassicEditorSelectionPopupTrigger } from "@classic/types";
import Producer from "../../../contribution/toolbar/producer.vue";
import { useBlockFormatting } from "./use-formatting";
import FeatureSubmenu from "./feature-submenu.vue";

const props = defineProps<{
  /** Mounted editor and presentation context. */
  model: ClassicEditorShellModel;
  /** Complete range owned by this menu. */
  trigger: ClassicEditorSelectionPopupTrigger;
  /** Feature-owned paragraph style conversions. */
  types: readonly QuireKitToolbarEntry[];
  /** Parent surface for palette and alignment ownership. */
  parentId: string;
  /** Document overlay host shared with retained producers. */
  portalTarget: HTMLElement;
}>();
const emit = defineEmits<{
  /** Existing type conversion chosen from the direct grid. */
  convert: [value: string];
  /** Completed format command. */
  close: [];
}>();
const { adapter, widgets, direct, indents, submenus, register, release, isTargetCurrent, execute } = useBlockFormatting(toRef(props, "model"), props.trigger);
const label = computed(() => props.model.locale === "en" ? "Block type" : "块类型");
const items = computed(() => [...props.types, ...direct.value]);
/** @param event - A single public toolbar activation with the captured target. */
async function activate(event: QuireKitToolbarExecuteEvent): Promise<void> {
  if (!isTargetCurrent()) return;
  if (props.types.some(item => item.value === event.value)) emit("convert", event.value);
  else { await execute(event); emit("close"); }
}
</script>

<template>
  <EditorUIBlockTypeGrid :items="items" :label="label" @execute="activate" />
  <QuireMenuSeparator />
  <FeatureSubmenu v-for="item in submenus" :key="item.value" :item="item" :adapter="adapter" :indents="indents" @execute="activate" />
  <Producer v-for="item in widgets" :key="item.id" :feature-key="item.id" :factory="item.toolbar"
    :context="model.context!" active :open="false" :parent-id="parentId" :portal-target="portalTarget"
    :is-target-current="isTargetCurrent" @configuration="register" @release="release" />
</template>
