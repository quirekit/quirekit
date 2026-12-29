<script setup lang="ts">
import { ref } from "vue";
import { QuireButton, QuireIcon, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger } from "@quirekit/ui/vue";
import { reserveConversationEscape } from "../../conversations/groups";
import type { AiChatConversationSummary } from "../../conversations/types";
import ConversationList from "./list.vue";

const props = defineProps<{
  /** Accessible name of the current switcher. */
  readonly switchLabel: string;
  /** The document's conversations, pinned first and most recent first. */
  readonly conversations: readonly AiChatConversationSummary[];
  /** Displayed conversation. */
  readonly currentId: string;
  /** Title after resolving phone and empty-state labels. */
  readonly title: string;
  /** Switching waits while a conversation is opening. */
  readonly disabled: boolean;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Show a stored conversation. */
  open: [id: string];
  /** Rename a conversation. */
  rename: [id: string, title: string];
  /** Keep a conversation on top, or stop doing so. */
  pin: [id: string, pinned: boolean];
  /** Delete a conversation. */
  remove: [id: string];
}>();

const open = ref(false);
/** @param id - Conversation to show. */
function choose(id: string): void {
  open.value = false;
  if (id !== props.currentId) emit("open", id);
}
</script>

<template>
  <QuirePopoverRoot :open="open" placement="bottom-start" @escape-key-down="reserveConversationEscape" @update:open="open = $event">
    <QuirePopoverTrigger as-child>
      <QuireButton class="qk-ai-chat__conversation-trigger" size="sm" variant="ghost" :disabled="disabled"
        :aria-label="switchLabel" data-ai-conversation-trigger>
        <span class="qk-ai-chat__conversation-title">{{ title }}</span>
        <template #trailing><QuireIcon name="chevronDown" :size="12" /></template>
      </QuireButton>
    </QuirePopoverTrigger>
    <QuirePopoverContent width="min(300px, calc(100vw - 24px))" :show-arrow="false" border="subtle" padding="none" data-ai-conversation-list>
      <!-- Remounted on every open, so search, renaming and deleting start over. -->
      <ConversationList v-if="open" :conversations="conversations" :current-id="currentId" :locale="locale"
        @open="choose" @rename="(id, title) => emit('rename', id, title)" @pin="(id, pinned) => emit('pin', id, pinned)" @remove="emit('remove', $event)" />
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
