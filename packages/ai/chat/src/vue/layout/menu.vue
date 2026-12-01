<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireIcon, QuireIconButton, QuireMenu, QuireMenuRadioGroup, QuireMenuRadioItem } from "@quirekit/ui/vue";
import type { AiChatLayout } from "../../mount/types";

const props = defineProps<{
  /** Current layout. */
  readonly modelValue: AiChatLayout;
  /** Layouts the host arranges, in menu order. */
  readonly layouts: readonly AiChatLayout[];
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ /** Ask the host for another layout. */ "update:modelValue": [layout: AiChatLayout] }>();
const open = ref(false);
const icons: Readonly<Record<AiChatLayout, string>> = { side: "panelRight", wide: "columns2", page: "maximize" };
const text = computed(() => props.locale === "zh-CN"
  ? { title: "布局", side: ["侧边栏", "边写边问"], wide: ["宽屏", "加宽面板，常驻对话列表"], page: ["整页", "对话占主区，文档在右侧预览"] } as const
  : { title: "Layout", side: ["Side panel", "Ask while you write"], wide: ["Wide", "A wider panel with the conversation list"], page: ["Full page", "The conversation in front, the document previewed beside it"] } as const);
/** @param value - Chosen menu value. */
function choose(value: string): void {
  open.value = false;
  if (value !== props.modelValue && props.layouts.includes(value as AiChatLayout)) emit("update:modelValue", value as AiChatLayout);
}
</script>

<template>
  <QuireMenu v-model:open="open" :aria-label="text.title" placement="bottom-end" width="240px">
    <template #trigger>
      <QuireIconButton :label="`${text.title}: ${text[modelValue][0]}`" :title="text.title" size="sm" variant="ghost" data-ai-layout-trigger>
        <QuireIcon :name="icons[modelValue]" :size="16" />
      </QuireIconButton>
    </template>
    <QuireMenuRadioGroup :model-value="modelValue" @update:model-value="choose">
      <QuireMenuRadioItem v-for="layout in layouts" :key="layout" :value="layout" :description="text[layout][1]" close-on-select :data-ai-layout="layout">
        <template #leading><QuireIcon :name="icons[layout]" :size="16" /></template>
        {{ text[layout][0] }}
      </QuireMenuRadioItem>
    </QuireMenuRadioGroup>
  </QuireMenu>
</template>
