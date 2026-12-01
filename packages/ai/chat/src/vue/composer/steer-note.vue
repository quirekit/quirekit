<script setup lang="ts">
import { QuireIcon } from "@quirekit/ui/vue";

const props = defineProps<{
  /** What the person added while the answer was being written, or what happened to the conversation. */
  readonly text: string;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
  /** Marks a compaction instead of the person's addition. */
  readonly compaction?: boolean | undefined;
}>();
const zh = props.locale === "zh-CN";
</script>

<template>
  <div class="qk-ai-steer-note" role="note" :aria-label="compaction ? (zh ? '已压缩' : 'Compacted') : (zh ? '你的补充' : 'Your addition')" :data-compaction="compaction || undefined">
    <QuireIcon class="qk-ai-steer-note__icon" :name="compaction ? 'shrink' : 'cornerDownRight'" :size="16" />
    <span class="qk-ai-steer-note__label">{{ compaction ? (zh ? '已压缩' : 'Compacted') : (zh ? '你补充' : 'You added') }}</span>
    <span class="qk-ai-steer-note__text" dir="auto">{{ text }}</span>
  </div>
</template>
