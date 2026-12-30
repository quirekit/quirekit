<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { EditorHostMount } from "../../workspace/types";

const props = defineProps<{
  /** Renders the host's controls. */
  mount: EditorHostMount;
}>();
const container = ref<HTMLElement>();
let release: void | (() => void);
/** Runs the host's cleanup and leaves an empty container. */
function clear(): void {
  release?.();
  release = undefined;
  container.value?.replaceChildren();
}
/** Hands the container to the current host renderer. */
function render(): void { if (container.value) release = props.mount(container.value); }
onMounted(render);
watch(() => props.mount, () => { clear(); render(); });
onBeforeUnmount(clear);
</script>

<template><div ref="container" class="qk-editor-host-slot" /></template>
