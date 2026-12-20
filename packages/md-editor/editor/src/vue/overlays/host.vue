<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from "vue";
import "./styles.css";
const emit = defineEmits<{
  /** Physical target available only for this mounted editor. */ target: [element: HTMLElement | undefined];
}>();
const target = shallowRef<HTMLElement>();
watch(target, value => emit("target", value), { flush: "post" });
onBeforeUnmount(() => emit("target", undefined));
</script>
<template>
  <div class="md-overlay-host" data-md-editor-overlay data-qk-not-prose>
    <div ref="target" class="md-overlay-target"><slot /></div>
  </div>
</template>
