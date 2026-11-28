<script setup lang="ts">
import { computed, reactive } from "vue";
import { QuireChatMessagePart, QuireChatProcess } from "@quirekit/ui/vue";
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
const rows = computed(() => processRows(props.sequence.steps, inspected, anchors));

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
        @focusin="inspected.add(row[0].id)" @update:open="inspected.add(row[0].id)" />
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
