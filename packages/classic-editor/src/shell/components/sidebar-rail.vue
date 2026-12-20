<script setup lang="ts">
import { computed, toRef } from "vue";
import { EditorUISideToggle } from "@quirekit/editor-ui/vue/workspace";
import { useClassicEditorShellContributions } from "../composables/use/shell-contributions";
import type { ClassicEditorShellModel } from "../types";

const props = defineProps<{
  /** Reactive editor shell and its contributed panels. */ model: ClassicEditorShellModel;
}>();
const { select, text } = useClassicEditorShellContributions(toRef(props, "model"));
const panels = computed(() => select("sidebar-panel").filter(panel => panel.side === "right" && panel.showInRail));
const current = computed(() => {
  const sidebar = props.model.context?.ui.state.rightSidebar;
  return sidebar?.visible ? sidebar.activePanelId : undefined;
});

/** @param id Contributed panel selected from the right edge of the workspace. */
function toggle(id: string): void {
  const ui = props.model.context?.ui;
  if (current.value === id) ui?.closeSidebar("right");
  else ui?.openSidebarPanel("right", id);
}
</script>

<template>
  <div v-if="panels.length" class="qk-classic-editor__sidebar-rail">
    <EditorUISideToggle v-for="panel in panels" :key="panel.id" :label="text(panel.label)" :icon="panel.icon ?? 'panelRight'"
      :inline="!!model.compact" :active="current === panel.id" @toggle="toggle(panel.id)" />
  </div>
</template>
