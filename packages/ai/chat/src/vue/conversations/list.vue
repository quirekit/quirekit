<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { QuireButton, QuireIcon, QuireIconButton, QuireInput, QuireScrollArea, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatConversationSummary } from "../../conversations/types";
import { conversationTime, groupConversations } from "./groups";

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

const zh = computed(() => props.locale === "zh-CN");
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
const heading = { pinned: { "zh-CN": "置顶", en: "Pinned" }, today: { "zh-CN": "今天", en: "Today" }, earlier: { "zh-CN": "更早", en: "Earlier" } } as const;
const newTitle = computed(() => zh.value ? "新对话" : "New conversation");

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
  const value = draft.value.trim();
  if (id !== undefined && value && value !== props.conversations.find(item => item.id === id)?.title) emit("rename", id, value);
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
      <QuireInput v-model="query" size="sm" width="100%" clearable :placeholder="zh ? '搜索对话' : 'Search conversations'" :aria-label="zh ? '搜索对话' : 'Search conversations'">
        <template #leading><QuireIcon name="search" :size="16" /></template>
      </QuireInput>
    </div>
    <QuireScrollArea class="qk-ai-conversations__scroll" :label="zh ? '对话列表' : 'Conversations'">
      <QuireTypography v-if="!groups.length" as="p" variant="helper" class="qk-ai-conversations__empty">
        {{ conversations.length ? (zh ? '没有匹配的对话' : 'No matching conversations') : (zh ? '发送第一条消息后，对话会保存在这里' : 'Conversations are kept here once you send a message') }}
      </QuireTypography>
      <section v-for="group in groups" :key="group.id" class="qk-ai-conversations__group" :aria-label="heading[group.id][locale]">
        <QuireTypography as="h3" variant="helper" class="qk-ai-conversations__heading">{{ heading[group.id][locale] }}</QuireTypography>
        <div v-for="item in group.items" :key="item.id" class="qk-ai-conversations__row" :data-current="item.id === currentId || undefined" :data-ai-conversation="item.id">
          <div v-if="renaming === item.id" :ref="setRenameHost" class="qk-ai-conversations__rename">
            <QuireInput v-model="draft" size="sm" width="100%" :aria-label="zh ? '对话名称' : 'Conversation name'" :maxlength="80"
              @keydown.enter.prevent="commitRename" @keydown.esc.stop.prevent="renaming = undefined" @blur="commitRename" />
          </div>
          <div v-else-if="confirming === item.id" class="qk-ai-conversations__confirm" role="group" :aria-label="zh ? '确认删除' : 'Confirm deletion'">
            <QuireTypography as="span" variant="helper">{{ zh ? '删除后无法恢复' : 'This cannot be undone' }}</QuireTypography>
            <QuireButton size="xs" variant="ghost" @click="confirming = undefined">{{ zh ? '取消' : 'Cancel' }}</QuireButton>
            <QuireButton size="xs" variant="soft" color="danger" @click="remove(item.id)">{{ zh ? '删除' : 'Delete' }}</QuireButton>
          </div>
          <div v-else-if="acting === item.id" class="qk-ai-conversations__actions" role="group" :aria-label="zh ? '对话操作' : 'Conversation actions'"
            @keydown.esc.stop.prevent="acting = undefined">
            <QuireButton size="xs" variant="ghost" @click="startRename(item)">{{ zh ? '重命名' : 'Rename' }}</QuireButton>
            <QuireButton size="xs" variant="ghost" @click="togglePin(item)">{{ item.pinned ? (zh ? '取消置顶' : 'Unpin') : (zh ? '置顶' : 'Pin') }}</QuireButton>
            <QuireButton size="xs" variant="ghost" color="danger" @click="askRemove(item.id)">{{ zh ? '删除' : 'Delete' }}</QuireButton>
            <QuireIconButton class="qk-ai-conversations__more" size="xs" variant="ghost" :label="zh ? '收起操作' : 'Hide actions'" @click="acting = undefined"><QuireIcon name="close" :size="16" /></QuireIconButton>
          </div>
          <template v-else>
            <QuireButton layout="content" type="button" class="qk-ai-conversations__item" :aria-current="item.id === currentId ? 'true' : undefined" @click="emit('open', item.id)">
              <span class="qk-ai-conversations__name">{{ item.title || newTitle }}</span>
              <span class="qk-ai-conversations__time">{{ conversationTime(item.updatedAt, locale) }}</span>
            </QuireButton>
            <QuireIconButton class="qk-ai-conversations__more" size="xs" variant="ghost" :label="zh ? '更多操作' : 'More actions'"
              @click="confirming = undefined; acting = item.id"><QuireIcon name="moreHorizontal" :size="16" /></QuireIconButton>
          </template>
        </div>
      </section>
    </QuireScrollArea>
  </div>
</template>
