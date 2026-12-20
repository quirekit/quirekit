<script setup lang="ts">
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
const value = computed(() => mode.value === "manual" ? String(zoom.value) : mode.value);
const locale = computed(() => props.model.context?.locale ?? props.model.locale);
const english = computed(() => locale.value === "en");
const label = computed(() => english.value ? "Zoom" : "缩放");
const modes = computed(() => [
  { value: "fit-content", label: english.value ? "Fit text" : "适应正文" },
  { value: "fit-width", label: english.value ? "Fit width" : "适应页宽" },
  { value: "fit-page", label: english.value ? "Fit page" : "整页" }
]);
const overlay = useClassicEditorOverlay("zoom-select", undefined, undefined, undefined, {
  dismissOnOutsidePointer: () => false, dismissOnEscape: () => false
});
// Computed from the locale value, so a replaced context alone hands the select the same object.
const contentProps = computed(() => ({ ...overlay.ownerAttributes, lang: locale.value }));
/** @param value - Public select value, validated by the UI state controller. */
function select(value: string | undefined): void {
  if (value === "fit-width" || value === "fit-page" || value === "fit-content") props.model.context?.ui.setZoomMode(value);
  else if (value !== undefined) props.model.context?.ui.setZoom(Number(value));
  overlay.close();
}
</script>

<template>
  <EditorUIZoomControl class="qk-classic-editor__zoom" :label="label" :out-label="english ? 'Zoom out' : '缩小'"
    :in-label="english ? 'Zoom in' : '放大'" :value="value" :modes="modes" :percent="zoom" :step="10" include-effective
    :trigger-props="overlay.ownerAttributes" :content-props="contentProps" :open="overlay.isVisible()"
    @update:open="overlay.setVisible($event === true)" @select="select" @zoom="model.context?.ui.setZoom($event)" />
</template>
