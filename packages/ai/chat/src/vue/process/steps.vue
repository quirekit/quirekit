<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import { QuireChatMessagePart, QuireChatProcess } from "@quirekit/ui/vue";
import LiveReasoning from "./live-reasoning.vue";
import { processRows } from "./sequence";
import type { ProcessSequence, ProcessStep } from "./types";

const props = defineProps<{
  /** Adjacent steps in their original message. */
  readonly sequence: ProcessSequence;
  /** Current presentation language. */
  readonly locale: "zh-CN" | "en";
}>();
const inspected = reactive(new Set<string>());
const anchors = reactive(new Set<string>());
const opened = reactive(new Set<string>());
const expandedReasoning = reactive(new Set<string>());
const rows = computed(() => processRows(props.sequence.steps, inspected, anchors));

// Only the live tail follows the stream. Stable ids let a reader collapse it or inspect history between deltas.
watch(() => {
  const tail = props.sequence.steps.at(-1);
  return tail?.kind === "reasoning" && tail.state === "streaming" ? tail.id : undefined;
}, (active, previous) => {
  if (previous) expandedReasoning.delete(previous);
  if (active) expandedReasoning.add(active);
}, { immediate: true });

/** @param step - Step explicitly inspected by the reader. @param open - Requested disclosure state. */
function inspect(step: ProcessStep, open: boolean): void {
  inspected.add(step.id);
  if (step.kind !== "reasoning") return;
  if (open) expandedReasoning.add(step.id);
  else expandedReasoning.delete(step.id);
}

/** @param steps - Finished steps in one summary. @returns Distinct human-readable activities. */
function description(steps: readonly ProcessStep[]): string {
  return [...new Set(steps.map(step => step.title ?? (props.locale === "zh-CN" ? "思考" : "Reasoning")))]
    .join(props.locale === "zh-CN" ? "、" : ", ");
}
</script>

<template>
  <div class="qk-ai-chat__steps">
    <template v-for="row in rows" :key="row[0].id">
      <QuireChatMessagePart v-if="row.length === 1" :part="row[0]" :message-id="sequence.messageId"
        :open="row[0].kind === 'reasoning' ? expandedReasoning.has(row[0].id) : undefined"
        @focusin="inspected.add(row[0].id)" @update:open="inspect(row[0], $event)">
        <template v-if="row[0].kind === 'reasoning' && row[0].state === 'streaming'" #reasoning="{ part }">
          <LiveReasoning v-if="expandedReasoning.has(part.id)" :text="part.text" :label="locale === 'zh-CN' ? '当前思考' : 'Current reasoning'" />
        </template>
      </QuireChatMessagePart>
      <QuireChatProcess v-else :process-id="row[0].id" icon="listTree"
        :title="locale === 'zh-CN' ? `已完成 ${row.length} 个步骤` : `${row.length} steps completed`"
        :summary="description(row)" @focusin="anchors.add(row[0].id)" @update:open="value => { if (value) opened.add(row[0].id); }">
        <template v-if="opened.has(row[0].id)">
          <QuireChatMessagePart v-for="step in row" :key="step.id" :part="step" :message-id="sequence.messageId" />
        </template>
      </QuireChatProcess>
    </template>
  </div>
</template>
