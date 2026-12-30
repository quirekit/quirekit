<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireChatProcess } from "@quirekit/ui/vue";
import type { AiChatExecutionTraceEntry, AiChatWorkspaceOptions } from "../../types";
import { chatTaskHeader, chatTaskDetails } from "../../session/usage/task";

const props = defineProps<{
  /** Settled assistant task including the task's wall time. */
  readonly task: AiChatExecutionTraceEntry;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
  /** How the host's own tools read. */
  readonly tools?: AiChatWorkspaceOptions["tools"];
}>();
const open = ref(false);
const header = computed(() => chatTaskHeader(props.task,props.locale));
const details = computed(() => chatTaskDetails(props.task,props.locale,props.tools));
</script>

<template>
  <QuireChatProcess v-model:open="open" :process-id="task.id + '-usage'" :state="task.status" :title="header.title" :meta="header.meta">
    <div v-if="open" class="qk-ai-usage">
      <div v-if="details.report">{{ details.report }}</div>
      <dl v-if="details.totals.length" class="qk-ai-usage__totals">
        <template v-for="[label,value] in details.totals" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></template>
      </dl>
      <div>{{ details.summary }}</div>
      <ol :aria-label="details.label">
        <li v-for="row in details.rows" :key="row.title">
          <div class="qk-ai-usage__row"><span>{{ row.title }}</span><span>{{ row.duration }}</span></div>
          <div v-if="row.counts" class="qk-ai-usage__counts">
            <span v-for="value in row.counts" :key="value">{{ value }}</span>
          </div>
          <div v-else>{{ details.unavailable }}</div>
        </li>
      </ol>
      <div>{{ details.note }}</div>
    </div>
  </QuireChatProcess>
</template>
