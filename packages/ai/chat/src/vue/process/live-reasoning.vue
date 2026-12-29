<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import { followChatText } from "../../transcript/process/follow";

defineProps<{
  /** Public text streamed by the responder. */
  readonly text: string;
  /** Accessible name for keyboard scrolling. */
  readonly label: string;
}>();
const viewport = useTemplateRef<HTMLElement>("viewport");
const content = useTemplateRef<HTMLElement>("content");
const scrollable = ref(false);
let disconnect: (() => void) | undefined;
onMounted(() => {
  if (viewport.value && content.value) disconnect = followChatText(viewport.value, content.value, value => { scrollable.value = value; });
});
onBeforeUnmount(() => disconnect?.());
</script>

<template>
  <div ref="viewport" class="qk-ai-chat__live-reasoning qk-scrollbars" :tabindex="scrollable ? 0 : undefined"
    :role="scrollable ? 'region' : undefined" :aria-label="scrollable ? label : undefined">
    <div ref="content" dir="auto">{{ text }}</div>
  </div>
</template>
