<script setup lang="ts">
/// <reference path="../styles.d.ts" />
import "katex/dist/katex.min.css";
import { computed, onMounted, onBeforeUnmount, shallowRef, watch } from "vue";
import { createMarkdownPreview, markdownPreviewClass, type MarkdownPreview } from "@quirekit/incremark-core";
import "@quirekit/incremark-core/preview.css";
const props = defineProps<{
  /** Confirmed semantic renderer. */ kind: MarkdownPreview["kind"];
  /** Exact original fallback, including delimiters. */ source: string;
  /** Explicit grammar of the fenced source. */ language?: NonNullable<MarkdownPreview["language"]>;
  /** Confirmed body without outer syntax. */ text: string;
}>();
const parent = shallowRef<HTMLElement>();
const inputs = computed<MarkdownPreview>(() => ({
  kind: props.kind, source: props.source, text: props.text, ...(props.language && { language: props.language }),
}));
let handle: ReturnType<typeof createMarkdownPreview> | undefined;
onMounted(() => {
  handle = createMarkdownPreview(parent.value!);
  handle.update(inputs.value);
});
watch(inputs, value => handle?.update(value));
onBeforeUnmount(() => handle?.destroy());
</script>
<template><span ref="parent" :class="markdownPreviewClass(kind)" data-variant="soft" data-qk-not-prose /></template>
