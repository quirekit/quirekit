<script setup lang="ts">
import { conversationLabels } from "../../session/choices/conversations";
import { QuireButton, QuireIcon } from "@quirekit/ui/vue";
import type { AiChatConversationSummary } from "../../conversations/types";
import ConversationList from "./list.vue";

const props = defineProps<{
  /** The document's conversations. */
  readonly conversations: readonly AiChatConversationSummary[];
  /** Displayed conversation. */
  readonly currentId: string;
  /** Switching waits while a conversation is opening. */
  readonly disabled: boolean;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Start a new conversation. */
  create: [];
  /** Show a stored conversation. */
  open: [id: string];
  /** Rename a conversation. */
  rename: [id: string, title: string];
  /** Keep a conversation on top, or stop doing so. */
  pin: [id: string, pinned: boolean];
  /** Delete a conversation. */
  remove: [id: string];
}>();
/** @param id - Chosen conversation; the displayed one stays as it is. */
function choose(id: string): void { if (!props.disabled && id !== props.currentId) emit("open", id); }
</script>

<template>
  <nav class="qk-ai-chat__sidebar" :aria-label="conversationLabels(locale).nav" data-ai-conversation-sidebar>
    <QuireButton class="qk-ai-chat__sidebar-new" size="sm" variant="soft" block :disabled="disabled" @click="emit('create')">
      <template #leading><QuireIcon name="plus" :size="16" /></template>
      {{ conversationLabels(locale).fresh }}
    </QuireButton>
    <ConversationList :conversations="conversations" :current-id="currentId" :locale="locale"
      @open="choose" @rename="(id, title) => emit('rename', id, title)" @pin="(id, pinned) => emit('pin', id, pinned)" @remove="emit('remove', $event)" />
  </nav>
</template>
