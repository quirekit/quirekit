<script setup lang="ts">
import { computed } from "vue";
import { QuireIcon } from "@quirekit/ui/vue";
import type { EditorUIBlockDragPreviewState } from "./types";
import "./styles.css";

const props = defineProps<{
  /** Current drag summary and drop line. */ readonly preview: EditorUIBlockDragPreviewState;
  /** Summary text when the blocks have no text. */ readonly fallback: string;
  /** Document overlay owning the preview. Standalone previews use client coordinates when omitted. */ readonly portalTarget?: HTMLElement | undefined;
}>();
const position = computed(() => {
  const origin = props.portalTarget?.getBoundingClientRect();
  return { position: props.portalTarget ? "absolute" as const : "fixed" as const,
    left: `${props.preview.x - (origin?.left ?? 0)}px`, top: `${props.preview.y - (origin?.top ?? 0)}px` };
});
const lineStyle = computed(() => {
  const line = props.preview.line, origin = props.portalTarget?.getBoundingClientRect();
  return line ? { position: props.portalTarget ? "absolute" as const : "fixed" as const,
    left: `${line.x - (origin?.left ?? 0)}px`, top: `${line.y - (origin?.top ?? 0)}px`, width: `${line.width}px` } : undefined;
});
</script>

<template>
  <Teleport :to="portalTarget" :disabled="!portalTarget">
  <div class="qk-block-ghost qk-layout-row" :style="position" data-block-ghost>
    <QuireIcon name="gripVertical" :size="16" />
    <span class="qk-block-ghost__text qk-layout-truncate">{{ preview.text || fallback }}</span>
    <span v-if="preview.count > 1" class="qk-block-ghost__count">{{ preview.count }}</span>
  </div>
  <div v-if="preview.line" class="qk-block-drop-line" :style="lineStyle" data-block-drop-line />
  </Teleport>
</template>
