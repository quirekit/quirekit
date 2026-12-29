<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { QuireButton, QuireIcon, QuireSegmented, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatStartPage, AiChatStartTask, AiChatStartTemplate } from "../../start/types";
import { chatStartView } from "../../start/defaults";

const props = defineProps<{
  /** Host greeting, tasks and templates; general document tasks when absent. */
  readonly page: AiChatStartPage | undefined;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
  /** Where the workspace sits; the side panel shows a compact page. */
  readonly layout: "side" | "wide" | "page";
}>();
const emit = defineEmits<{
  /** Put a task's skill and words in the composer. */
  task: [task: AiChatStartTask];
  /** Put a template's words in the composer. */
  template: [template: AiChatStartTemplate];
}>();
defineSlots<{
  /** Composer placed under the greeting, for the wide and full-page layouts. */ composer?(): unknown;
  /** Document actions displayed with the introductory tasks. */ suggestions?(): unknown;
}>();

const group = ref<string | null>(null);
const content = computed(() => chatStartView(props.page, props.locale, group.value));
watch(() => content.value.group, value => { group.value = value; }, { immediate: true });
</script>

<template>
  <div class="qk-ai-start" :data-layout="layout">
    <QuireTypography as="h2" class="qk-ai-start__title" :variant="layout === 'side' ? 'sectionTitle' : 'pageTitle'">{{ content.title }}</QuireTypography>
    <slot name="composer" />
    <slot name="suggestions" />
    <div v-if="content.tasks?.length" class="qk-ai-start__tasks" role="group" :aria-label="content.common">
      <QuireButton v-for="task in content.tasks" :key="task.id" class="qk-ai-start__task" variant="soft" size="sm" :data-ai-start-task="task.id" @click="emit('task', task)">
        <template v-if="task.icon" #leading><QuireIcon :name="task.icon" :size="16" /></template>
        {{ task.label }}
      </QuireButton>
    </div>
    <section v-if="content.shown.length" class="qk-ai-start__templates" :aria-label="content.label">
      <div class="qk-ai-start__templates-head">
        <QuireTypography as="h3" variant="control" class="qk-ai-start__templates-title">{{ content.label }}</QuireTypography>
        <QuireSegmented v-if="content.groups.length > 1" v-model="group" size="sm" :items="content.groups" :label="content.grouping" />
      </div>
      <div class="qk-ai-start__grid">
        <QuireButton layout="content" v-for="template in content.shown" :key="template.id" type="button" class="qk-ai-start__template" :data-ai-start-template="template.id"
          :title="template.description" @click="emit('template', template)">
          <span class="qk-ai-start__preview" :style="{ aspectRatio: template.ratio }">
            <img v-if="template.image" :src="template.image" alt="" loading="lazy" decoding="async" />
          </span>
          <span class="qk-ai-start__name">{{ template.label }}</span>
          <span v-if="template.description && layout !== 'side'" class="qk-ai-start__description">{{ template.description }}</span>
        </QuireButton>
      </div>
    </section>
  </div>
</template>
