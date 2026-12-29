<script setup lang="ts">
import { chatTools } from "../../session/choices/tools";
import { chatLayoutChoices } from "../../session/choices/layouts";
import { computed, ref } from "vue";
import { QuireIcon, QuireIconButton, QuireMenu, QuireMenuItem, QuireMenuRadioGroup, QuireMenuRadioItem, QuireMenuSeparator, QuireMenuSubmenu } from "@quirekit/ui/vue";
import type { AiChatLayout } from "../../mount/types";
import type { AiChatHeaderAction } from "../../types";

const props = defineProps<{
  /** Host actions listed with the panel's own. */
  readonly actions: readonly AiChatHeaderAction[];
  /** Whether the model connection can be configured. */
  readonly configurable: boolean;
  /** Current layout. */
  readonly layout: AiChatLayout;
  /** Layouts the host arranges, in menu order; the position menu shows for two or more. */
  readonly layouts: readonly AiChatLayout[];
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Show the images and files of this conversation. */
  files: [];
  /** Show context and model usage. */
  usage: [];
  /** Show answer preferences. */
  preferences: [];
  /** Show the model connection. */
  settings: [];
  /** Run a host action. */
  action: [action: AiChatHeaderAction];
  /** Ask the host for another layout. */
  "update:layout": [layout: AiChatLayout];
}>();
const open = ref(false);
const tools = computed(() => chatTools(props.locale));
const { icons } = chatLayoutChoices(props.locale);
const names = computed(() => chatLayoutChoices(props.locale).names);
/** @param value - Chosen menu value. */
function choose(value: string): void {
  open.value = false;
  if (value !== props.layout && props.layouts.includes(value as AiChatLayout)) emit("update:layout", value as AiChatLayout);
}
</script>

<template>
  <QuireMenu v-model:open="open" :aria-label="tools.more" placement="bottom-end" min-width="200px">
    <template #trigger>
      <QuireIconButton :label="tools.more" :title="tools.more" size="sm" variant="ghost" data-ai-more-trigger><QuireIcon name="moreHorizontal" :size="16" /></QuireIconButton>
    </template>
    <QuireMenuItem v-for="item in tools.library" :key="item.value" :value="item.value" @select="item.value === 'files' ? emit('files') : emit('usage')">
      <template #leading><QuireIcon :name="item.icon" :size="16" /></template>{{ item.label }}
    </QuireMenuItem>
    <QuireMenuSeparator />
    <QuireMenuItem v-for="action in actions" :key="action.id" :value="`action:${action.id}`" @select="emit('action', action)">
      <template #leading><QuireIcon :name="action.icon" :size="16" /></template>{{ action.labelForLocale?.(locale) ?? action.label }}
    </QuireMenuItem>
    <QuireMenuItem value="preferences" @select="emit('preferences')"><template #leading><QuireIcon :name="tools.preferences.icon" :size="16" /></template>{{ tools.preferences.label }}</QuireMenuItem>
    <QuireMenuItem v-if="configurable" value="settings" @select="emit('settings')"><template #leading><QuireIcon :name="tools.settings.icon" :size="16" /></template>{{ tools.settings.label }}</QuireMenuItem>
    <template v-if="layouts.length > 1">
      <QuireMenuSeparator />
      <QuireMenuSubmenu width="240px" trigger-class="qk-ai-chat__layout-trigger">
        <template #trigger>{{ tools.position }}</template>
        <template #leading><QuireIcon :name="icons[layout]" :size="16" /></template>
        <QuireMenuRadioGroup :model-value="layout" @update:model-value="choose">
          <QuireMenuRadioItem v-for="item in layouts" :key="item" :value="item" :description="names[item][1]" close-on-select :data-ai-layout="item">
            <template #leading><QuireIcon :name="icons[item]" :size="16" /></template>{{ names[item][0] }}
          </QuireMenuRadioItem>
        </QuireMenuRadioGroup>
      </QuireMenuSubmenu>
    </template>
  </QuireMenu>
</template>
