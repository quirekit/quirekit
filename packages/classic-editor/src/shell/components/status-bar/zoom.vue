<script setup lang="ts">
import { classicZoomControls, selectClassicZoom } from "../../stage/zoom";
import { computed } from "vue";
import { EditorUIZoomControl } from "@quirekit/editor-ui/vue/workspace";
import type { ClassicEditorShellModel } from "../../types";
import { useClassicEditorOverlay } from "../../overlays/registry";

/** Reading controls use product UI state; they never issue document commands. */
interface Props {
  /** Mounted shell context and locale. */
  readonly model: ClassicEditorShellModel;
}
const props = defineProps<Props>();
const zoom = computed(() => props.model.context?.ui.state.zoom ?? 100);
const mode = computed(() => props.model.context?.ui.state.zoomMode ?? "manual");
const locale = computed(() => props.model.context?.locale ?? props.model.locale);
const controls = computed(() => classicZoomControls(locale.value === "en", zoom.value, mode.value));
const overlay = useClassicEditorOverlay("zoom-select", undefined, undefined, undefined, {
  dismissOnOutsidePointer: () => false, dismissOnEscape: () => false
});
// Computed from the locale value, so a replaced context alone hands the select the same object.
const contentProps = computed(() => ({ ...overlay.ownerAttributes, lang: locale.value }));
/** @param value - Public select value, validated by the UI state controller. */
function select(value: string | undefined): void {
  if (props.model.context) selectClassicZoom(props.model.context.ui, value);
  overlay.close();
}
</script>

<template>
  <EditorUIZoomControl class="qk-classic-editor__zoom" v-bind="controls"
    :trigger-props="overlay.ownerAttributes" :content-props="contentProps" :open="overlay.isVisible()"
    @update:open="overlay.setVisible($event === true)" @select="select" @zoom="model.context?.ui.setZoom($event)" />
</template>
