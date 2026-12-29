<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { AiChatLayout } from "../../mount/types";
import { bindChatResize, chatResizeLabels } from "../../layout/resize";

const props = defineProps<{
  /** Host-selected panel layout. */
  readonly layout: AiChatLayout;
  /** Language for the keyboard-accessible divider. */
  readonly locale: "zh-CN" | "en";
}>();
const grip = ref<HTMLElement>();
const bounds = ref({ min: 0, max: 0, now: 0, dragging: false });
const text = computed(() => chatResizeLabels(props.locale));
watch([grip, () => props.layout], ([element, layout], _, cleanup) => {
  if (element) cleanup(bindChatResize(element, layout, value => { bounds.value = value; }));
}, { flush:"post" });
</script>

<template>
  <div ref="grip" class="qk-ai-chat__resize" :data-dragging="bounds.dragging || undefined"
    :role="bounds.max ? 'separator' : undefined" :tabindex="bounds.max ? 0 : undefined" aria-orientation="vertical"
    :aria-label="text.label" :title="text.title"
    :aria-valuemin="bounds.min" :aria-valuemax="bounds.max" :aria-valuenow="bounds.now" />
</template>
