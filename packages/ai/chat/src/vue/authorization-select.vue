<script setup lang="ts">
import {
  QuireButton,
  QuireDialogContent,
  QuireDialogRoot,
  QuireIcon,
  QuireMenu,
  QuireMenuRadioGroup,
  QuireMenuRadioItem
} from "@quirekit/ui/vue";
import { chatAuthorizationIntent, chatAuthorizationChoices } from "../session/choices/authorization";
import { computed, ref } from "vue";
import type { AiChatAuthorizationMode, AiChatAuthorizationPresentation } from "../types";

const props = defineProps<{
  /** Active product locale. */
  readonly locale: "zh-CN" | "en";
  /** Current durable authorization preset. */
  readonly modelValue: AiChatAuthorizationMode;
  /** Whether a running turn freezes its captured preset. */
  readonly disabled: boolean;
  /** Host wording that replaces the generic label and description of a preset. */
  readonly presentation?: Partial<Record<AiChatAuthorizationMode, AiChatAuthorizationPresentation>> | undefined;
}>();

const emit = defineEmits<{
  /** Commits an explicit authorization preset. */
  "update:modelValue": [mode: AiChatAuthorizationMode];
}>();

const open = ref(false);
const confirmingFullAccess = ref(false);
const menu = computed(() => chatAuthorizationChoices(props.locale, props.presentation));
const labels = computed(() => menu.value.labels);
const options = computed(() => menu.value.options);

/**
 * Selects a safe preset or enters explicit full-access confirmation.
 *
 * @param mode - User-selected preset.
 */
function choose(mode: string): void {
  open.value = false;
  const intent = chatAuthorizationIntent(props.modelValue, mode, props.disabled);
  confirmingFullAccess.value = intent === "confirm";
  if (intent === "request-approval") emit("update:modelValue", intent);
}

/** Commits full access after the user acknowledges its direct-write boundary. */
function confirmFullAccess(): void {
  if (!props.disabled) emit("update:modelValue", "full-access");
  open.value = false;
  confirmingFullAccess.value = false;
}

</script>

<template>
  <div>
    <QuireMenu
      v-model:open="open"
      :aria-label="menu.label"
      placement="top-start"
      width="240px"
    >
      <template #trigger>
        <QuireButton
          :data-mode="modelValue"
          :disabled="disabled"
          data-ai-authorization-trigger="true"
          size="xs"
          variant="ghost"
          :color="modelValue === 'full-access' ? 'warning' : 'neutral'"
          :aria-label="`${menu.label}: ${labels[modelValue]}`"
          :title="labels[modelValue]"
        >
          <template #leading><QuireIcon :name="modelValue === 'full-access' ? 'lockOpen' : 'lock'" :size="12" /></template>
          <span class="qk-ai-chat__auth-label">{{ labels[modelValue] }}</span>
          <template #trailing><QuireIcon name="chevronDown" :size="12" /></template>
        </QuireButton>
      </template>
      <QuireMenuRadioGroup
        :model-value="modelValue"
        @update:model-value="choose"
      >
        <QuireMenuRadioItem v-for="option in options" :key="option.value" :value="option.value" :description="option.description" close-on-select>
          <template #leading><QuireIcon :name="option.icon" :size="16" /></template>
          {{ labels[option.value] }}
        </QuireMenuRadioItem>
      </QuireMenuRadioGroup>
    </QuireMenu>
    <QuireDialogRoot
      v-model:open="confirmingFullAccess"
      role="alertdialog"
    >
      <QuireDialogContent
        :title="menu.title"
        :description="menu.description"
        size="mini"
        height="auto"
        :show-close="false"
      >
        <template #footer>
          <QuireButton size="sm" variant="text" @click="confirmingFullAccess = false">
            {{ locale === 'zh-CN' ? '取消' : 'Cancel' }}
          </QuireButton>
          <QuireButton size="sm" color="danger" variant="solid" @click="confirmFullAccess">
            {{ locale === 'zh-CN' ? '启用' : 'Enable' }}
          </QuireButton>
        </template>
      </QuireDialogContent>
    </QuireDialogRoot>
  </div>
</template>
