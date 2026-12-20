<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

defineProps<{
  /** Public text streamed by the responder. */
  readonly text: string;
  /** Accessible name for keyboard scrolling. */
  readonly label: string;
}>();
const viewport = useTemplateRef<HTMLElement>("viewport");
const content = useTemplateRef<HTMLElement>("content");
const scrollable = ref(false);
let following = true;
let observer: ResizeObserver | undefined;

/** Keep the reader's place until they scroll back to the latest line. */
function onScroll(): void {
  const area = viewport.value;
  if (area) following = area.scrollHeight - area.clientHeight - area.scrollTop <= 2;
}

onMounted(() => {
  const area = viewport.value;
  const Observer = area?.ownerDocument.defaultView?.ResizeObserver;
  if (!area || !content.value || !Observer) return;
  // Follow line wraps and panel resizes without forcing layout on every token.
  observer = new Observer(() => {
    scrollable.value = area.scrollHeight > area.clientHeight;
    if (!scrollable.value) following = true;
    if (following && scrollable.value) area.scrollTop = area.scrollHeight;
  });
  observer.observe(content.value);
  observer.observe(area);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div ref="viewport" class="qk-ai-chat__live-reasoning qk-scrollbars" :tabindex="scrollable ? 0 : undefined"
    :role="scrollable ? 'region' : undefined" :aria-label="scrollable ? label : undefined" @scroll="onScroll">
    <div ref="content" dir="auto">{{ text }}</div>
  </div>
</template>
