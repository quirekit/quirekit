<script setup lang="ts">
import { computed, ref, toRef, watch } from "vue";
import { useClassicEditorShellContributions } from "../composables/use/shell-contributions";
import { bindClassicSidebarResize } from "../sidebar";
import type { ClassicEditorShellModel } from "../types";

const props = defineProps<{
  /** Reactive editor shell, whose left sidebar this divider resizes. */ model: ClassicEditorShellModel;
}>();
const { message } = useClassicEditorShellContributions(toRef(props, "model"));
const grip = ref<HTMLElement>();
const bounds = ref({ min: 0, max: 0, now: 0, dragging: false });
const visible = computed(() => !props.model.compact && props.model.context?.ui.state.leftSidebar.visible === true);
watch(grip, (element, _, cleanup) => {
  const root = element?.closest<HTMLElement>(".qk-classic-editor");
  if (!element || !root) return;
  cleanup(bindClassicSidebarResize(element, {
    root,
    sidebar: () => visible.value && element.parentElement?.hidden === false ? element.parentElement : null,
    notify: state => { bounds.value = state; }
  }));
}, { flush: "post" });
</script>

<template>
  <div ref="grip" class="qk-classic-editor__sidebar-resize" role="separator" tabindex="0" :hidden="!visible"
    aria-orientation="vertical" :aria-label="message('resizeOutline')" :title="message('resizeOutlineHint')"
    :aria-valuemin="bounds.min" :aria-valuemax="bounds.max" :aria-valuenow="bounds.now"
    :data-dragging="bounds.dragging || undefined" />
</template>
