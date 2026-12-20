<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from "vue";
import "./styles.css";
const emit = defineEmits<{
  /** Physical layer available only for this mounted editor. */ target: [element: HTMLElement | undefined];
}>();
const target = shallowRef<HTMLElement>();
watch(target, value => emit("target", value), { flush: "post" });
onBeforeUnmount(() => emit("target", undefined));
</script>
<template>
  <div ref="target" class="md-document-layer" data-md-document-layer data-qk-not-prose><slot v-if="target" /></div>
</template>
