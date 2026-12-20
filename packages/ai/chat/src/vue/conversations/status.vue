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
/** Fraction of the automatic budget at which manual compaction is offered. */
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
const pressure = computed(() => {
  const current = props.context;
  return current?.compactAt && current.compactAt > 0 ? Math.round(current.tokens / current.compactAt * 100) : share.value;
});
/** @param tokens - Token count. @returns A short count such as 12k. */
const short = (tokens: number) => tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens);
const detail = computed(() => {
  const current = props.context;
  if (!current) return undefined;
  const estimated = current.estimated ? (zh.value ? "估计约 " : "estimated ") : "";
  const boundary = current.compactAt ? ` · ${zh.value ? "自动压缩" : "Auto-compact"} ${current.compactAt.toLocaleString(props.locale)}` : "";
  return `${zh.value ? "上下文" : "Context"} ${estimated}${short(current.tokens)} / ${short(current.window)}${boundary}`;
});
</script>

<template>
  <div v-if="notice" class="qk-ai-chat__status" role="status" data-ai-chat-status><QuireTypography as="span" variant="helper">{{ notice }}</QuireTypography></div>
  <div v-else-if="thinking !== undefined || share !== undefined" class="qk-ai-chat__status" data-ai-chat-status>
    <QuireTypography v-if="thinking !== undefined" as="span" variant="helper">{{ thinking }}</QuireTypography>
    <span v-if="thinking !== undefined && share !== undefined" class="qk-ai-chat__status-dot" aria-hidden="true">·</span>
    <span v-if="share !== undefined" class="qk-ai-chat__status-context" :title="detail">
      <QuireProgress class="qk-ai-chat__status-meter" shape="circle" size="sm" :circle-size="12" :circle-thickness="2" :model-value="share" :tone="(pressure ?? 0) >= 80 ? 'warning' : 'primary'" :label="detail ?? ''" :show-value="false" :show-label="false" />
      <QuireTypography as="span" variant="helper">{{ zh ? "上下文" : "Context" }} {{ context?.estimated ? "≈" : "" }}{{ share }}%</QuireTypography>
    </span>
    <QuireButton v-if="compactable && pressure !== undefined && pressure >= offerAt" class="qk-ai-chat__status-compact" size="xs" variant="ghost"
      :title="zh ? '压缩较早的对话。也可输入 /compact 加保留重点' : 'Summarize earlier messages. Use /compact with a focus to guide the summary.'" @click="emit('compact')">{{ zh ? '压缩' : 'Compact' }}</QuireButton>
  </div>
</template>
