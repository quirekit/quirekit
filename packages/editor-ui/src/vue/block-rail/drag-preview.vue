<script setup lang="ts">
import { computed } from "vue";
import { QuireIcon } from "@quirekit/ui/vue";
import { projectBlockDragPreview } from "../../controls/block-rail/preview";
import type { EditorUIBlockDragPreviewState } from "./types";
import "./styles.css";

const props = defineProps<{
  /** Current drag summary and drop line. */ readonly preview: EditorUIBlockDragPreviewState;
  /** Summary text when the blocks have no text. */ readonly fallback: string;
  /** Document overlay owning the preview. Standalone previews use client coordinates when omitted. */ readonly portalTarget?: HTMLElement | undefined;
  /** Whether the refusal is worded in English. */ readonly english?: boolean;
}>();
const parts = computed(() => projectBlockDragPreview(
  props.preview, props.fallback, props.english, props.portalTarget?.getBoundingClientRect()
));
</script>

<template>
  <Teleport :to="portalTarget" :disabled="!portalTarget">
  <div class="qk-block-ghost qk-layout-row" :style="parts.ghost" data-block-ghost :data-block-refused="parts.refusal ? '' : undefined">
    <QuireIcon name="gripVertical" :size="16" />
    <span class="qk-block-ghost__text qk-layout-truncate">{{ parts.text }}</span>
    <span v-if="parts.count" class="qk-block-ghost__count">{{ parts.count }}</span>
    <span v-if="parts.refusal" class="qk-block-ghost__refusal" role="status">{{ parts.refusal }}</span>
  </div>
  <div v-if="parts.line" class="qk-block-drop-line" :style="parts.line" data-block-drop-line />
  </Teleport>
</template>
