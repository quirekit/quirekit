<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireChatProcess } from "@quirekit/ui/vue";
import type { AiChatExecutionTraceEntry } from "../../types";
import { requestLabel, summarizeRequests } from "./summary";

const props = defineProps<{
  /** Settled assistant task including the task's wall time. */
  readonly task: AiChatExecutionTraceEntry;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
}>();
const open = ref(false);
const zh = computed(() => props.locale === "zh-CN");
const requests = computed(() => props.task.requests ?? []);
// Defer both the totals and the individual rows until the person asks to inspect this reply.
const total = computed(() => summarizeRequests(requests.value));
const numbers = computed(() => new Intl.NumberFormat(props.locale));
/** @param value - Reported token count. @returns Localized count, or a dash when unavailable. */
function count(value?: number): string { return value === undefined ? "—" : numbers.value.format(value); }
/** @param ms - Measured elapsed milliseconds. @returns Duration in seconds. */
function duration(ms?: number): string {
  if (ms === undefined) return "—";
  return (ms < 100 ? "<0.1" : (ms / 1000).toFixed(1)) + (zh.value ? " 秒" : " s");
}
/** @param part - Token subset. @param all - Reported total. @returns Its share rounded to tenths. */
function percent(part: number, all: number): string {
  return all ? `${Math.round(part * 1000 / all) / 10}%` : "—";
}
const meta = computed(() => {
  const n = requests.value.length;
  return [zh.value ? `${n} 次请求` : `${n} request${n === 1 ? "" : "s"}`, duration(props.task.durationMs)].join(" · ");
});
</script>

<template>
  <QuireChatProcess v-model:open="open" :process-id="task.id + '-usage'" :state="task.status" :title="zh ? '本次用量' : 'Task usage'" :meta="meta">
    <div v-if="open" class="qk-ai-usage">
      <div v-if="total.reported !== requests.length">
        {{ zh ? `仅 ${total.reported}/${requests.length} 次请求返回用量` : `Usage reported for ${total.reported}/${requests.length} requests` }}
      </div>
      <dl v-if="total.reported" class="qk-ai-usage__totals">
        <dt>{{ zh ? '累计用量' : 'Total usage' }}</dt><dd>{{ count(total.input + total.output) }} tokens</dd>
        <dt>{{ zh ? '输入' : 'Input' }}</dt><dd>{{ count(total.input) }}</dd>
        <dt>{{ zh ? '缓存命中' : 'Cache hits' }}</dt><dd>{{ count(total.cacheRead) }} · {{ percent(total.cacheRead, total.input) }}</dd>
        <dt>{{ zh ? '未命中' : 'Cache misses' }}</dt><dd>{{ count(total.input - total.cacheRead) }}</dd>
        <template v-if="total.cacheWrite">
          <dt>{{ zh ? '其中写入缓存' : 'Of which written' }}</dt><dd>{{ count(total.cacheWrite) }}</dd>
        </template>
        <dt>{{ zh ? '输出' : 'Output' }}</dt><dd>{{ count(total.output) }}</dd>
        <dt>{{ zh ? '其中思考' : 'Reasoning' }}</dt>
        <dd>{{ count(total.reasoning) }}<template v-if="total.reasoning !== undefined && total.output"> · {{ percent(total.reasoning, total.output) }}</template></dd>
        <dt>{{ zh ? '回复及工具参数' : 'Answer and tool arguments' }}</dt>
        <dd>{{ count(total.reasoning === undefined ? undefined : total.output - total.reasoning) }}</dd>
        <template v-if="total.summaries">
          <dt>{{ zh ? '其中上下文压缩' : 'Context summaries' }}</dt>
          <dd>{{ total.summaries }} {{ zh ? '次' : 'calls' }} · {{ count(total.summariesReported === total.summaries ? total.summaryTokens : undefined) }} tokens</dd>
        </template>
      </dl>
      <div>{{ zh ? `工具调用 ${total.tools} 次 · 失败 ${total.failures} 次 · 模型重试 ${total.retries} 次`
        : `${total.tools} tool calls · ${total.failures} failed · ${total.retries} model retries` }}</div>
      <ol :aria-label="zh ? '逐次请求' : 'Individual requests'">
        <li v-for="(row, index) in requests" :key="index">
          <div class="qk-ai-usage__row"><span>{{ index + 1 }}. {{ requestLabel(row, zh) }}</span><span>{{ duration(row.durationMs) }}</span></div>
          <div v-if="row.tokens" class="qk-ai-usage__counts">
            <span>{{ zh ? '输入' : 'In' }} {{ count(row.tokens.input) }}</span>
            <span>{{ zh ? '命中' : 'Hits' }} {{ count(row.tokens.cacheRead) }}</span>
            <span>{{ zh ? '未命中' : 'Misses' }} {{ count(row.tokens.input - row.tokens.cacheRead) }}</span>
            <span>{{ zh ? '输出' : 'Out' }} {{ count(row.tokens.output) }}</span>
            <span>{{ zh ? '思考' : 'Reasoning' }} {{ count(row.tokens.reasoning) }}</span>
          </div>
          <div v-else>{{ zh ? '用量未返回' : 'Usage unavailable' }}</div>
        </li>
      </ol>
      <div>{{ zh ? '累计输入包含重复上下文。单次耗时不含后续工具执行和审批等待。'
        : 'Input includes repeated context. Request times exclude subsequent tools and approval waits.' }}</div>
    </div>
  </QuireChatProcess>
</template>
