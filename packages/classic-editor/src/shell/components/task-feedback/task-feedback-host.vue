<script setup lang="ts">
import { QuireButton, QuireIcon, QuireIconButton } from "@quirekit/ui/vue";
import { shallowRef, watch } from "vue";
import type { ClassicEditorShellModel } from "../../types";
import { observeClassicTaskNotice } from "./notice";
import type { ClassicTaskNotice } from "./types";

/** Root-local task error feedback inputs. */
interface ClassicEditorTaskFeedbackHostProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
}

const props = defineProps<ClassicEditorTaskFeedbackHostProps>();
const notice = shallowRef<ClassicTaskNotice>();
watch(
  () => [props.model.context?.instance.tasks, props.model.context?.locale ?? props.model.locale] as const,
  ([controller, locale], _, cleanup) => {
    if (!controller) notice.value = undefined;
    else cleanup(observeClassicTaskNotice(controller, locale, next => { notice.value = next; }));
  },
  { immediate: true }
);
</script>

<template>
  <section v-if="notice"
    :key="notice.generation" class="qk-classic-editor__operation-notice"
    data-qk-task-feedback data-placement="inline" :data-tone="notice.tone"
  >
    <QuireIcon class="qk-classic-editor__operation-notice-icon" :name="notice.icon" :size="16" aria-hidden="true" />
    <div class="qk-classic-editor__operation-notice-body" :role="notice.role">
      <div class="qk-classic-editor__operation-notice-heading">
        <strong>{{ notice.label }}</strong>
        <span v-if="notice.status">{{ notice.status }}</span>
      </div>
      <p v-if="notice.description">{{ notice.description }}</p>
    </div>
    <div class="qk-classic-editor__operation-notice-actions">
      <QuireButton v-if="notice.retry" size="xs" variant="outline" @click="notice.retry">
        {{ notice.retryLabel }}
      </QuireButton>
      <QuireIconButton inline class="qk-panel-close" :label="notice.closeLabel" @click="notice.dismiss">
        <QuireIcon name="close" :size="16" />
      </QuireIconButton>
    </div>
  </section>
</template>
