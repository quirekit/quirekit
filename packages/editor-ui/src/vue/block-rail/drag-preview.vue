<script setup lang="ts">
import { computed } from "vue";
import { QuireIcon } from "@quirekit/ui/vue";
import type { EditorUIBlockDragPreviewState } from "./types";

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
  <div class="qk-block-ghost" :style="position" data-block-ghost>
    <QuireIcon name="gripVertical" :size="16" />
    <span class="qk-block-ghost__text">{{ preview.text || fallback }}</span>
    <span v-if="preview.count > 1" class="qk-block-ghost__count">{{ preview.count }}</span>
  </div>
  <div v-if="preview.line" class="qk-block-drop-line" :style="lineStyle" data-block-drop-line />
  </Teleport>
</template>

<style>
.qk-block-ghost { position: fixed; z-index: 100; pointer-events: none; display: flex; align-items: center; gap: var(--qk-space-inline); max-width: 280px; padding: var(--qk-space-inline-tight) var(--qk-space-inline); border-radius: var(--qk-radius-control); background: var(--qk-color-surface-raised); color: var(--qk-color-text-primary); box-shadow: var(--qk-elevation-overlay); font: var(--qk-type-helper-font-size)/var(--qk-type-helper-line-height) var(--qk-type-helper-font-family); }
.qk-block-ghost__text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qk-block-ghost__count { color: var(--qk-color-text-secondary); font-variant-numeric: tabular-nums; }
.qk-block-drop-line { position: fixed; z-index: 100; height: 2px; background: var(--qk-color-action-primary); pointer-events: none; }
.qk-block-drop-line::before { content: ""; position: absolute; width: 6px; height: 6px; left: -3px; top: -2px; border-radius: 50%; background: inherit; }
</style>
