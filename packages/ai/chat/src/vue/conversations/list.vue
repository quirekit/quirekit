<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { QuireButton, QuireIcon, QuireIconButton, QuireInput, QuireScrollArea, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatConversationSummary } from "../../conversations/types";
import { conversationLabels } from "../../session/choices/conversations";
import { conversationRename, conversationTime, groupConversations } from "../../conversations/groups";

const props = defineProps<{
  /** The document's conversations, pinned first and most recent first. */
  readonly conversations: readonly AiChatConversationSummary[];
  /** Displayed conversation. */
  readonly currentId: string;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Show a conversation; the displayed one too, so a popover can close. */
  open: [id: string];
  /** Rename a conversation. */
  rename: [id: string, title: string];
  /** Keep a conversation on top, or stop doing so. */
  pin: [id: string, pinned: boolean];
  /** Delete a conversation. */
  remove: [id: string];
}>();

const text = computed(() => conversationLabels(props.locale));
const query = ref("");
const renaming = ref<string>();
const draft = ref("");
const confirming = ref<string>();
// Row whose actions are shown in place of its title, so row actions never open a second overlay.
const acting = ref<string>();
let renameHost: HTMLElement | null = null;
/** @param element - Element holding the rename field, or null once it is gone. */
function setRenameHost(element: unknown): void { renameHost = element instanceof HTMLElement ? element : null; }
const groups = computed(() => groupConversations(props.conversations, query.value));

/** @param item - Conversation whose title becomes editable. */
async function startRename(item: AiChatConversationSummary): Promise<void> {
  acting.value = undefined;
  renaming.value = item.id;
  draft.value = item.title;
  await nextTick();
  renameHost?.querySelector("input")?.select();
}
/** Keeps a changed, non-empty title and leaves renaming. */
function commitRename(): void {
  const id = renaming.value;
  renaming.value = undefined;
  if (id === undefined) return;
  const value = conversationRename(props.conversations, id, draft.value);
  if (value) emit("rename", id, value);
}
/** @param event - Keep composition keystrokes inside the active rename field. */
function renameKey(event: KeyboardEvent): void {
  if (event.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Enter") commitRename();
  else renaming.value = undefined;
}
/** @param item - Conversation to pin or unpin. */
function togglePin(item: AiChatConversationSummary): void {
  acting.value = undefined;
  emit("pin", item.id, !item.pinned);
}
/** @param id - Conversation whose deletion waits for confirmation. */
function askRemove(id: string): void {
  acting.value = undefined;
  confirming.value = id;
}
/** @param id - Conversation to delete after confirmation. */
function remove(id: string): void {
  confirming.value = undefined;
  emit("remove", id);
}
</script>

<template>
  <div class="qk-ai-conversations">
    <div class="qk-ai-conversations__search">
      <QuireInput v-model="query" size="sm" width="100%" clearable :placeholder="text.search" :aria-label="text.search">
        <template #leading><QuireIcon name="search" :size="16" /></template>
      </QuireInput>
    </div>
    <QuireScrollArea class="qk-ai-conversations__scroll" :label="text.list">
      <QuireTypography v-if="!groups.length" as="p" variant="helper" class="qk-ai-conversations__empty">
        {{ conversations.length ? text.none : text.empty }}
      </QuireTypography>
      <section v-for="group in groups" :key="group.id" class="qk-ai-conversations__group" :aria-label="text.heading[group.id]">
        <QuireTypography as="h3" variant="helper" class="qk-ai-conversations__heading">{{ text.heading[group.id] }}</QuireTypography>
        <div v-for="item in group.items" :key="item.id" class="qk-ai-conversations__row" :data-current="item.id === currentId || undefined" :data-ai-conversation="item.id">
          <div v-if="renaming === item.id" :ref="setRenameHost" class="qk-ai-conversations__rename">
            <QuireInput v-model="draft" size="sm" width="100%" :aria-label="text.name" :maxlength="80"
              @keydown="renameKey" @blur="commitRename" />
          </div>
          <div v-else-if="confirming === item.id" class="qk-ai-conversations__confirm" role="group" :aria-label="text.confirm" @keydown.esc.stop.prevent="confirming = undefined">
            <QuireTypography as="span" variant="helper">{{ text.warning }}</QuireTypography>
            <QuireButton size="xs" variant="ghost" @click="confirming = undefined">{{ text.cancel }}</QuireButton>
            <QuireButton size="xs" variant="soft" color="danger" @click="remove(item.id)">{{ text.remove }}</QuireButton>
          </div>
          <div v-else-if="acting === item.id" class="qk-ai-conversations__actions" role="group" :aria-label="text.actions"
            @keydown.esc.stop.prevent="acting = undefined">
            <QuireButton size="xs" variant="ghost" @click="startRename(item)">{{ text.rename }}</QuireButton>
            <QuireButton size="xs" variant="ghost" @click="togglePin(item)">{{ item.pinned ? text.unpin : text.pin }}</QuireButton>
            <QuireButton size="xs" variant="ghost" color="danger" @click="askRemove(item.id)">{{ text.remove }}</QuireButton>
            <QuireIconButton class="qk-ai-conversations__more" size="xs" variant="ghost" :label="text.hide" @click="acting = undefined"><QuireIcon name="close" :size="16" /></QuireIconButton>
          </div>
          <template v-else>
            <QuireButton layout="content" type="button" class="qk-ai-conversations__item" :aria-current="item.id === currentId ? 'true' : undefined" @click="emit('open', item.id)">
              <span class="qk-ai-conversations__name">{{ item.title || text.fresh }}</span>
              <span class="qk-ai-conversations__time">{{ conversationTime(item.updatedAt, locale) }}</span>
            </QuireButton>
            <QuireIconButton class="qk-ai-conversations__more" size="xs" variant="ghost" :label="text.more"
              @click="confirming = undefined; acting = item.id"><QuireIcon name="moreHorizontal" :size="16" /></QuireIconButton>
          </template>
        </div>
      </section>
    </QuireScrollArea>
  </div>
</template>
