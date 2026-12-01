<script setup lang="ts">
import { computed } from "vue";
import { QuireButton, QuireProgress, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatContextUsage } from "../../conversations/types";
import type { AiChatThinkingLevel } from "../../types";

const props = defineProps<{
  /** Thinking level of the selected model; absent when it has none to choose. */
  readonly thinkingLevel: AiChatThinkingLevel | undefined;
  /** Context the latest answer used; absent before the first answer of a conversation. */
  readonly context: AiChatContextUsage | undefined;
  /** Whether the conversation can be compacted now. */
  readonly compactable: boolean;
  /** Short note in place of the status, such as why nothing was compacted. */
  readonly notice?: string | undefined;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ /** Compact the conversation to free context. */ compact: [] }>();
/** Context share from which compacting is offered. */
const offerAt = 60;

const zh = computed(() => props.locale === "zh-CN");
const thinking = computed(() => {
  const level = props.thinkingLevel;
  if (level === undefined) return undefined;
  return { off: zh.value ? "不思考" : "No thinking", high: zh.value ? "深度思考" : "Deep thinking", max: zh.value ? "最大思考" : "Max thinking" }[level];
});
const share = computed(() => {
  const usage = props.context;
  if (usage === undefined || !(usage.window > 0)) return undefined;
  return Math.min(100, Math.round(usage.tokens / usage.window * 100));
});
/** @param tokens - Token count. @returns A short count such as 12k. */
const short = (tokens: number) => tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens);
const detail = computed(() => props.context === undefined ? undefined
  : `${zh.value ? "上下文" : "Context"} ${short(props.context.tokens)} / ${short(props.context.window)}`);
</script>

<template>
  <div v-if="notice" class="qk-ai-chat__status" role="status" data-ai-chat-status><QuireTypography as="span" variant="helper">{{ notice }}</QuireTypography></div>
  <div v-else-if="thinking !== undefined || share !== undefined" class="qk-ai-chat__status" data-ai-chat-status>
    <QuireTypography v-if="thinking !== undefined" as="span" variant="helper">{{ thinking }}</QuireTypography>
    <span v-if="thinking !== undefined && share !== undefined" class="qk-ai-chat__status-dot" aria-hidden="true">·</span>
    <span v-if="share !== undefined" class="qk-ai-chat__status-context" :title="detail">
      <QuireProgress class="qk-ai-chat__status-meter" shape="circle" size="sm" :model-value="share" :tone="share >= 80 ? 'warning' : 'primary'" :label="detail ?? ''" :show-value="false" :show-label="false" />
      <QuireTypography as="span" variant="helper">{{ zh ? `上下文 ${share}%` : `Context ${share}%` }}</QuireTypography>
    </span>
    <QuireButton v-if="compactable && share !== undefined && share >= offerAt" class="qk-ai-chat__status-compact" size="xs" variant="ghost"
      :title="zh ? '把较早的对话压缩成摘要，释放上下文' : 'Summarize earlier messages to free context'" @click="emit('compact')">{{ zh ? '压缩' : 'Compact' }}</QuireButton>
  </div>
</template>
