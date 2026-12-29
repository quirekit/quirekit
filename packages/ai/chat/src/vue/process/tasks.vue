<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireButton, QuireChatProcess, QuireIcon, QuireTextarea, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatController } from "../../types";
import type { ChatPlan } from "../../transcript/process/types";
import { chatPlanView, directChatPlan } from "../../transcript/process/plan";

const props = defineProps<{
  /** Progress projection. */
  readonly data: unknown;
  /** Live controls. */
  readonly controller: AiChatController;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ resume: [message: string, step?: string] }>();
const task = computed(() => props.data as ChatPlan);
const view = computed(() => chatPlanView(task.value, props.locale));
const edit = ref(-1);
const draft = ref("");
const busy = ref(false);
const notice = ref("");

/** @param instruction - User request to change a running plan. */
async function direct(instruction: string): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    const result = await directChatPlan(props.controller, task.value.id, instruction, props.locale);
    if (result.sent) edit.value = -1;
    notice.value = result.notice;
  } finally { busy.value = false; }
}
</script>

<template>
  <QuireChatProcess :process-id="task.id" icon="listTree" :title="view.title" :meta="view.meta" :default-open="view.open">
    <ol class="qk-ai-chat__task-steps">
      <li v-for="(row, index) in view.rows" :key="index">
        <QuireIcon :name="row.icon" :size="16" /><span>{{ row.label }}</span>
        <QuireTypography as="span" variant="helper">{{ row.status }}</QuireTypography>
        <div v-if="row.detail" class="qk-ai-chat__step-controls">{{ row.detail }}</div>
        <div v-if="row.state !== 'done'" class="qk-ai-chat__step-controls">
          <QuireButton v-if="task.settled" size="sm" variant="text" @click="emit('resume', task.messageId, row.label)">{{ view.resume }}</QuireButton>
          <QuireButton v-else-if="task.parallel && row.state === 'running'" size="sm" variant="text" @click="controller.stopHelper?.(task.id, index)">{{ view.stop }}</QuireButton>
          <template v-else-if="!task.parallel && controller.options.responder.steer">
            <QuireButton size="sm" variant="text" :disabled="busy" @click="direct(row.skip)">{{ view.skip }}</QuireButton>
            <QuireButton v-if="row.next" size="sm" variant="text" :disabled="busy" @click="direct(row.next)">{{ view.next }}</QuireButton>
            <QuireButton size="sm" variant="text" @click="edit = edit === index ? -1 : index; draft = row.label">{{ view.edit }}</QuireButton>
            <template v-if="edit === index">
              <QuireTextarea v-model="draft" :aria-label="view.field" />
              <QuireButton variant="soft" size="sm" :disabled="busy || !draft.trim()" @click="direct(row.prefix + draft)">{{ view.send }}</QuireButton>
            </template>
          </template>
        </div>
      </li>
    </ol>
    <span role="status">{{ notice }}</span>
  </QuireChatProcess>
</template>
