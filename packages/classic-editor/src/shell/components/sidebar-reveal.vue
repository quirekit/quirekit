<script setup lang="ts">
import { computed, toRef } from "vue";
import { QuireIconButton, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import { useClassicEditorShellContributions } from "../composables/use/shell-contributions";
import type { ClassicEditorShellModel } from "../types";
import SvgIcon from "./svg-icon.vue";

/** Inputs for the control that brings a collapsed left sidebar back. */
interface ClassicEditorSidebarRevealProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
}

const props = defineProps<ClassicEditorSidebarRevealProps>();
const { message, select, text } = useClassicEditorShellContributions(toRef(props, "model"));
const panels = computed(() => select("sidebar-panel"));
const sidebar = computed(() => props.model.context?.ui.state.leftSidebar);
// The panel shown before the collapse, or the first one the left side can present.
const panel = computed(() => {
  const left = panels.value.filter(candidate => candidate.side === "left");
  return left.find(candidate => candidate.id === sidebar.value?.activePanelId) ?? left[0];
});
const shown = computed(() => !props.model.compact && sidebar.value?.visible === false && panel.value !== undefined);
const label = computed(() => panel.value === undefined ? "" : message("showSidebarPanel", { panel: text(panel.value.label) }));

/** Opens the left sidebar on the panel this control stands for. */
function reveal(): void {
  if (panel.value !== undefined) props.model.context?.ui.openSidebarPanel("left", panel.value.id);
}
</script>

<template>
  <div class="qk-classic-editor__sidebar-reveal" data-qk-classic-sidebar-reveal="left">
    <QuireTooltipRoot v-if="shown" :open-delay="420" placement="right">
      <QuireTooltipTrigger as-child>
        <QuireIconButton variant="ghost" size="sm" :label="label" @pointerdown.prevent @click="reveal">
          <SvgIcon :name="panel?.icon ?? 'panelLeftOpen'" />
        </QuireIconButton>
      </QuireTooltipTrigger>
      <QuireTooltipContent :content="label" />
    </QuireTooltipRoot>
  </div>
</template>
