<script setup lang="ts">
import { EditorUIColorMenu } from "@quirekit/editor-ui/vue/formatting";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { useClassicColorToolbar } from "./factory";

const props = defineProps<{
  /** Existing color owner projected into an inline submenu body. */
  scope: QuireKitToolbarRendererScope;
}>();
const controller = props.scope.context as ReturnType<typeof useClassicColorToolbar>;
const { editableColor, resetActive, recentColors, labels, palette } = controller;
/** @param color - Accepted color, or null for none. */
function commit(color: string | null): void {
  props.scope.execute(color);
  props.scope.setExpanded(false);
}
const english = props.scope.item.overlayProps?.contentAttributes?.lang === "en";
</script>

<template>
  <EditorUIColorMenu :color="editableColor" :reset-active="resetActive" :recent-colors="recentColors"
    v-bind="{ ...labels, ...palette }" :disabled="scope.disabled" content-class="qk-classic-color-menu-content"
    :apply-label="english ? 'Apply' : '应用'" @commit="commit" />
</template>
