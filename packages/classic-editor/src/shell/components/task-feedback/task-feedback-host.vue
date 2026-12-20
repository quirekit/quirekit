<script setup lang="ts">
import { QuireButton, QuireIcon, QuireIconButton } from "@quirekit/ui/vue";
import { computed, toRef, watch } from "vue";
import type { ClassicEditorTaskRecord } from "../../../types";
import type { ClassicEditorShellModel } from "../../types";
import { taskMessage } from "./localization";
import { resolveTaskLabel, resolveTaskStatus } from "./presenter";
import { useClassicEditorTaskFeedback } from "./use/task-feedback";

/** Root-local task error feedback inputs. */
interface ClassicEditorTaskFeedbackHostProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
}

const props = defineProps<ClassicEditorTaskFeedbackHostProps>();
const { controller, snapshot } = useClassicEditorTaskFeedback(toRef(props, "model"));
const locale = computed(() => props.model.context?.locale ?? props.model.locale);
// Keep one actionable task in the chrome while independent failures wait for dismissal.
const failure = computed(() => snapshot.value.tasks.find((task) => task.phase === "error" && !task.toastDismissed));
const description = computed(() => failure.value?.diagnostics.find((item) => item.message)?.message);

watch(snapshot, (current) => {
  for (const task of current.tasks) {
    if (task.phase === "inserted" || task.phase === "completed" || task.phase === "cancelled") {
      controller.value?.dismissToast(task.taskId);
    }
  }
}, { immediate: true });

/** @param task - Task shown in the scoped recovery action. @returns Whether this attempt still owns the notice. */
function isCurrentFailure(task: ClassicEditorTaskRecord): boolean {
  const current = controller.value?.snapshot.tasks.find((item) => item.taskId === task.taskId);
  return current?.generation === task.generation && current.attempt === task.attempt && current.phase === "error";
}

/** @param task - Failed task with an admitted recovery action. */
function retry(task: ClassicEditorTaskRecord): void {
  if (isCurrentFailure(task)) controller.value?.requestRetry(task.taskId);
}

/** @param task - Failed task whose inline notice is being dismissed. */
function dismiss(task: ClassicEditorTaskRecord): void {
  if (isCurrentFailure(task)) controller.value?.dismissToast(task.taskId);
}
</script>

<template>
  <section v-if="failure"
    :key="failure.generation" class="qk-classic-editor__operation-notice"
    data-qk-task-feedback data-placement="inline" data-tone="error"
  >
    <QuireIcon class="qk-classic-editor__operation-notice-icon" name="circleX" :size="16" aria-hidden="true" />
    <div class="qk-classic-editor__operation-notice-body" role="alert">
      <div class="qk-classic-editor__operation-notice-heading">
        <strong>{{ resolveTaskLabel(failure, locale) }}</strong>
        <span>{{ resolveTaskStatus(failure, locale) }}</span>
      </div>
      <p v-if="description">{{ description }}</p>
    </div>
    <div class="qk-classic-editor__operation-notice-actions">
      <QuireButton v-if="failure.canRetry" size="xs" variant="outline" @click="retry(failure)">
        {{ taskMessage(locale, "retry") }}
      </QuireButton>
      <QuireIconButton inline class="qk-panel-close" :label="taskMessage(locale, 'close')" @click="dismiss(failure)">
        <QuireIcon name="close" :size="16" />
      </QuireIconButton>
    </div>
  </section>
</template>
