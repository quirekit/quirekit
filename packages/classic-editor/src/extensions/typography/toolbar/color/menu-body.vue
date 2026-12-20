<script setup lang="ts">
import { EditorUIColorMenu } from "@quirekit/editor-ui/vue/formatting";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { ClassicColorToolbarController } from "./types";

const props = defineProps<{
  /** Existing color owner projected into an inline submenu body. */
  scope: QuireKitToolbarRendererScope;
}>();
const controller = props.scope.context as ClassicColorToolbarController;
const { editableColor, resetActive, recentColors, labels, palette } = controller;
const english = props.scope.item.overlayProps?.contentAttributes?.lang === "en";
</script>

<template>
  <EditorUIColorMenu :color="editableColor" :reset-active="resetActive" :recent-colors="recentColors"
    v-bind="{ ...labels, ...palette }" :disabled="scope.disabled" content-class="qk-classic-color-menu-content"
    :apply-label="english ? 'Apply' : '应用'" @commit="scope.execute($event)" />
</template>
