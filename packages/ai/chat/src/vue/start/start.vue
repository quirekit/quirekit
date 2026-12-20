<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { QuireButton, QuireIcon, QuireSegmented, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatStartPage, AiChatStartTask, AiChatStartTemplate } from "../../start/types";
import { defaultStartPage } from "./defaults";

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

const content = computed(() => props.page ?? defaultStartPage(props.locale));
const title = computed(() => content.value.title ?? (props.locale === "zh-CN" ? "今天想写什么？" : "What would you like to write today?"));
const groups = computed(() => [...new Set((content.value.templates ?? []).map(template => template.group ?? ""))]);
const group = ref<string | null>(null);
watch(groups, value => { if (group.value === null || !value.includes(group.value)) group.value = value[0] ?? null; }, { immediate: true });
const shown = computed(() => (content.value.templates ?? []).filter(template => groups.value.length < 2 || (template.group ?? "") === group.value));
</script>

<template>
  <div class="qk-ai-start" :data-layout="layout">
    <QuireTypography as="h2" class="qk-ai-start__title" :variant="layout === 'side' ? 'sectionTitle' : 'pageTitle'">{{ title }}</QuireTypography>
    <slot name="composer" />
    <slot name="suggestions" />
    <div v-if="content.tasks?.length" class="qk-ai-start__tasks" role="group" :aria-label="locale === 'zh-CN' ? '常用任务' : 'Common tasks'">
      <QuireButton v-for="task in content.tasks" :key="task.id" class="qk-ai-start__task" variant="soft" size="sm" :data-ai-start-task="task.id" @click="emit('task', task)">
        <template v-if="task.icon" #leading><QuireIcon :name="task.icon" :size="16" /></template>
        {{ task.label }}
      </QuireButton>
    </div>
    <section v-if="content.templates?.length" class="qk-ai-start__templates" :aria-label="content.templatesTitle ?? (locale === 'zh-CN' ? '模板' : 'Templates')">
      <div class="qk-ai-start__templates-head">
        <QuireTypography as="h3" variant="control" class="qk-ai-start__templates-title">{{ content.templatesTitle ?? (locale === 'zh-CN' ? '模板' : 'Templates') }}</QuireTypography>
        <QuireSegmented v-if="groups.length > 1" v-model="group" size="sm" :items="groups.map(value => ({ value, label: value }))" :label="locale === 'zh-CN' ? '模板分组' : 'Template groups'" />
      </div>
      <div class="qk-ai-start__grid">
        <QuireButton layout="content" v-for="template in shown" :key="template.id" type="button" class="qk-ai-start__template" :data-ai-start-template="template.id"
          :title="template.description" @click="emit('template', template)">
          <span class="qk-ai-start__preview" :style="{ aspectRatio: String(template.aspect ?? 16 / 9) }">
            <img v-if="template.image" :src="template.image" alt="" loading="lazy" decoding="async" />
          </span>
          <span class="qk-ai-start__name">{{ template.label }}</span>
          <span v-if="template.description && layout !== 'side'" class="qk-ai-start__description">{{ template.description }}</span>
        </QuireButton>
      </div>
    </section>
  </div>
</template>
