<script setup lang="ts">
import { QuireIcon } from "@quirekit/ui/vue";

defineProps<{
  /** What the person added while the answer was being written. */
  readonly text: string;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
</script>

<template>
  <div class="qk-ai-steer-note" role="note" :aria-label="locale === 'zh-CN' ? '你的补充' : 'Your addition'">
    <QuireIcon class="qk-ai-steer-note__icon" name="cornerDownRight" :size="16" />
    <span class="qk-ai-steer-note__label">{{ locale === 'zh-CN' ? '你补充' : 'You added' }}</span>
    <span class="qk-ai-steer-note__text" dir="auto">{{ text }}</span>
  </div>
</template>
