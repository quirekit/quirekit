<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireButton, QuireIcon, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger } from "@quirekit/ui/vue";
import type { AiChatConversationSummary } from "../../conversations/types";
import ConversationList from "./list.vue";

const props = defineProps<{
  /** Use a compact title beside phone navigation. */
  readonly phone?: boolean;
  /** The document's conversations, pinned first and most recent first. */
  readonly conversations: readonly AiChatConversationSummary[];
  /** Displayed conversation. */
  readonly currentId: string;
  /** Title of the displayed conversation; absent until its first request. */
  readonly title: string | undefined;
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

const zh = computed(() => props.locale === "zh-CN");
const open = ref(false);
const newTitle = computed(() => zh.value ? "新对话" : props.phone ? "New chat" : "New conversation");
/** @param id - Conversation to show. */
function choose(id: string): void {
  open.value = false;
  if (id !== props.currentId) emit("open", id);
}
</script>

<template>
  <QuirePopoverRoot :open="open" placement="bottom-start" @update:open="open = $event">
    <QuirePopoverTrigger as-child>
      <QuireButton class="qk-ai-chat__conversation-trigger" size="sm" variant="ghost" :disabled="disabled"
        :aria-label="`${zh ? '切换对话' : 'Switch conversation'}: ${title || newTitle}`" data-ai-conversation-trigger>
        <span class="qk-ai-chat__conversation-title">{{ title || newTitle }}</span>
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
