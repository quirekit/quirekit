<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireButton, QuireChatProcess, QuireIcon, QuireTextarea, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatController, AiChatTaskPart } from "../../types";

const props = defineProps<{
  /** Progress projection. */
  readonly data: unknown;
  /** Live controls. */
  readonly controller: AiChatController;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ resume: [message: string, step?: string] }>();
const zh = computed(() => props.locale === "zh-CN");
const task = computed(() => props.data as AiChatTaskPart & { settled: boolean; messageId: string });
const done = computed(() => task.value.steps.filter(step => step.state === "done").length);
const title = computed(() => zh.value ? task.value.parallel ? "并行任务" : "任务计划" : task.value.parallel ? "Parallel tasks" : "Plan");
const labels = computed(() => zh.value
  ? { pending: "待处理", running: "进行中", failed: "失败", done: "已完成", stopped: "未完成", cancelled: "已取消" }
  : { pending: "Pending", running: "Running", failed: "Failed", done: "Done", stopped: "Incomplete", cancelled: "Cancelled" });
const edit = ref(-1);
const draft = ref("");
const busy = ref(false);
const notice = ref("");
const rows = computed(() => task.value.steps.map(step => {
  const status = step.cancelled ? "cancelled" : task.value.settled && (step.state === "running" || step.state === "pending") ? "stopped" : step.state;
  return { ...step, status: labels.value[status], icon: status === "done" ? "check" : status === "running" ? "clock" : status === "failed" ? "alertTriangle" : "circle" };
}));

/** Send a change through the responder's steering channel. Only the next plan event can mark it applied.
 * @param instruction - Scope and instruction for the current plan.
 */
async function direct(instruction: string): Promise<void> {
  busy.value = true;
  try {
    const ok = await props.controller.directPlan?.(task.value.id, instruction);
    if (ok) edit.value = -1;
    notice.value = ok ? zh.value ? "已发送调整请求" : "Change requested" : zh.value ? "未发送，请稍后再试" : "Not sent. Try again.";
  } finally { busy.value = false; }
}
</script>

<template>
  <QuireChatProcess :process-id="task.id" icon="listTree" :title="title" :meta="done + ' / ' + rows.length" :default-open="!task.settled || done < rows.length">
    <ol class="qk-ai-chat__task-steps">
      <li v-for="(row, index) in rows" :key="index">
        <QuireIcon :name="row.icon" :size="16" /><span>{{ row.label }}</span>
        <QuireTypography as="span" variant="helper">{{ row.status }}</QuireTypography>
        <div v-if="task.parallel && (row.detail || row.ms != null)" class="qk-ai-chat__step-controls">
          {{ row.detail }} {{ row.ms != null ? (row.ms / 1000).toFixed(1) + 's' : '' }} {{ row.output != null ? row.output + ' tokens' : '' }}
        </div>
        <div v-if="row.state !== 'done'" class="qk-ai-chat__step-controls">
          <QuireButton v-if="task.settled" size="sm" variant="text" @click="emit('resume', task.messageId, row.label)">{{ zh ? '只续做这一步' : 'Resume this step' }}</QuireButton>
          <QuireButton v-else-if="task.parallel && row.state === 'running'" size="sm" variant="text" @click="controller.stopHelper?.(task.id, index)">{{ zh ? '停止此任务' : 'Stop this task' }}</QuireButton>
          <template v-else-if="!task.parallel && controller.options.responder.steer">
            <QuireButton size="sm" variant="text" :disabled="busy" @click="direct((zh ? '请跳过这一步并更新计划 ' : 'Skip this step and update the plan ') + row.label)">{{ zh ? '跳过' : 'Skip' }}</QuireButton>
            <QuireButton v-if="row.state === 'pending' && index > 0" size="sm" variant="text" :disabled="busy" @click="direct((zh ? '请将此步骤调整为下一步并更新计划 ' : 'Move this step to next and update the plan ') + row.label)">{{ zh ? '优先处理' : 'Move next' }}</QuireButton>
            <QuireButton size="sm" variant="text" @click="edit = edit === index ? -1 : index; draft = row.label">{{ zh ? '调整' : 'Edit' }}</QuireButton>
            <template v-if="edit === index">
              <QuireTextarea v-model="draft" :aria-label="zh ? '调整步骤' : 'Change step'" />
              <QuireButton variant="soft" size="sm" :disabled="busy || !draft.trim()" @click="direct((zh ? '请更新计划 ' : 'Change plan step ') + row.label + ' → ' + draft)">{{ zh ? '发送调整' : 'Send change' }}</QuireButton>
            </template>
          </template>
        </div>
      </li>
    </ol>
    <span role="status">{{ notice }}</span>
  </QuireChatProcess>
</template>
