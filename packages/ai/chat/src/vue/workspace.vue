<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef } from "vue";
import { QuireButton, QuireChatComposer, QuireChatMessageList, QuireIcon, QuireIconButton, QuireScrollArea, QuireSpace, QuireTypography } from "@quirekit/ui/vue";
import type { QuireKitChatActionDetails, QuireKitChatComposerInstance } from "@quirekit/ui";
import { expandedCodeComponents, QuireMarkdown } from "@quirekit/incremark/vue";
import type { AiChatController, AiChatReview } from "../types";
import AuthorizationSelect from "./authorization-select.vue";
import DocumentReview from "./document-review.vue";
import ModelSelect from "./model-select.vue";
import Welcome from "./welcome/welcome.vue";
import { projectChatMessages } from "./projection";
import RequestQueue from "./composer/queue.vue";
import LiveSelection from "./composer/live-selection.vue";
import SelectionQuote from "./composer/selection-quote.vue";
import ProcessSteps from "./process/steps.vue";
import type { ProcessSequence } from "./process/types";

const props = defineProps<{
  /** Product-owned controller; mounting never owns its lifetime. */
  readonly controller: AiChatController;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ /** Hide this surface while preserving its session. */ close: [] }>();
const snapshot = shallowRef(props.controller.getSnapshot());
const unsubscribe = props.controller.subscribe(value => { snapshot.value = value; });
onBeforeUnmount(unsubscribe);
// Draft keystrokes and model selection publish snapshots but do not change any transcript facts.
const history = computed(() => snapshot.value.messages);
const reviews = computed(() => snapshot.value.reviews);
const documentEvents = computed(() => snapshot.value.documentEvents);
const messages = computed(() => projectChatMessages({ messages: history.value, reviews: reviews.value, documentEvents: documentEvents.value }, props.locale));
const composer = ref<QuireKitChatComposerInstance>();
const disconnected = computed(() => props.controller.options.providerStatus?.state === "local" || props.controller.options.providerStatus?.state === "fallback");
const generating = computed(() => snapshot.value.pending && history.value.at(-1)?.pending === true);
const queueAvailable = computed(() => !disconnected.value && (generating.value || snapshot.value.queued.length > 0));
const queueCaptureFailed = ref(false);
const composerHint = computed(() => {
  const zh = props.locale === "zh-CN";
  if (generating.value) return zh ? "Enter 换行 · 可排队发送 · Esc 停止生成" : "Enter for a new line · Queue a follow-up · Esc to stop";
  if (snapshot.value.pending) return zh ? "正在切换对话…" : "Switching conversations…";
  if (disconnected.value) {
    if (!props.controller.options.providerSettings) return props.controller.options.providerStatus?.label[props.locale]
      ?? (zh ? "请在应用设置中配置模型连接。" : "Set up a model connection in your application settings.");
    return zh ? "连接模型后发送，草稿会保留" : "Connect a model to send. Your draft stays here.";
  }
  if (queueAvailable.value) return zh ? "可继续排队，或恢复发送待处理的请求" : "Queue another request or resume the queue";
  return zh ? "Enter 发送 · Shift + Enter 换行" : "Enter to send · Shift + Enter for a new line";
});
/** Put a suggestion or earlier request in the editable draft and return focus to it.
 * @param text - Instruction to insert for editing.
 */
async function addToDraft(text: string): Promise<void> {
  const draft = snapshot.value.draft;
  if (draft !== text && !draft.endsWith(`\n\n${text}`)) props.controller.setDraft(draft ? `${draft}\n\n${text}` : text);
  await focusComposer();
}
/** Restore keyboard focus after a disappearing queue control. */
async function focusComposer(): Promise<void> { await nextTick(); composer.value?.focus({ preventScroll: true }); }
/** Accept the current draft for the next available turn. */
function enqueue(): void {
  queueCaptureFailed.value = !props.controller.enqueue();
  void focusComposer();
}
/** @param id - Unsent request. @param edit - Whether to return its text to the draft. */
function withdraw(id: string, edit: boolean): void {
  const prompt = props.controller.withdrawQueued(id);
  if (edit && prompt !== undefined) void addToDraft(prompt);
  else void focusComposer();
}
/** Restore the user message paired with the chosen failed or stopped answer.
 * @param action - Message-scoped user intent.
 */
function onMessageAction(action: QuireKitChatActionDetails): void {
  if (action.actionId !== "restore-prompt") return;
  const index = history.value.findIndex(message => message.id === action.messageId);
  const prompt = history.value[index - 1];
  if (prompt?.role === "user") void addToDraft(prompt.content);
}
/** @param value - SDK review projection carried through a public custom Part. @returns Typed review. */
function asReview(value: unknown): AiChatReview { return value as AiChatReview; }
/** @param value - First-party sequence carried by the custom Part. @returns Ordered process steps. */
function asProcess(value: unknown): ProcessSequence { return value as ProcessSequence; }
</script>

<template>
  <section class="qk-ai-chat" data-ai-chat-workspace="true" data-qk-devtools-ignore-interactions aria-label="Quire AI">
    <header class="qk-ai-chat__header">
      <QuireSpace block justify="between" :wrap="false">
        <div class="qk-ai-chat__identity">
          <QuireIcon name="messageCircle" :size="20" />
          <QuireTypography as="span" variant="control">{{ controller.options.title ?? 'Quire AI' }}</QuireTypography>
        </div>
        <QuireSpace class="qk-ai-chat__header-actions" :gap="0" :wrap="false">
          <QuireIconButton v-for="action in controller.options.headerActions ?? []" :key="action.id" :label="action.label" :title="action.label" size="sm" variant="ghost" @click="action.run()"><QuireIcon :name="action.icon" :size="16" /></QuireIconButton>
          <QuireIconButton v-if="controller.options.providerSettings" :label="locale === 'zh-CN' ? '配置 AI 连接' : 'Configure AI connection'" :title="locale === 'zh-CN' ? '配置 AI 连接' : 'Configure AI connection'" size="sm" variant="ghost" @click="controller.options.providerSettings.open()"><QuireIcon name="settings" :size="16" /></QuireIconButton>
          <QuireIconButton :label="locale === 'zh-CN' ? '新对话' : 'New conversation'" :title="locale === 'zh-CN' ? '新对话' : 'New conversation'" size="sm" variant="ghost" @click="controller.reset()"><QuireIcon name="messageSquarePlus" :size="16" /></QuireIconButton>
          <span class="qk-ai-chat__header-divider" aria-hidden="true"></span>
          <QuireIconButton :label="locale === 'zh-CN' ? '关闭' : 'Close'" :title="locale === 'zh-CN' ? '关闭' : 'Close'" size="sm" variant="ghost" @click="emit('close')"><QuireIcon name="close" :size="16" /></QuireIconButton>
        </QuireSpace>
      </QuireSpace>
    </header>
    <QuireScrollArea v-if="!messages.length" class="qk-ai-chat__welcome-area" content-class="qk-ai-chat__welcome-content"
      :label="locale === 'zh-CN' ? '文档助手' : 'Document assistant'">
      <Welcome :locale="locale" @draft="addToDraft" />
    </QuireScrollArea>
    <QuireChatMessageList v-else :messages="messages" :conversation-id="snapshot.conversationId" height="100%"
      :label="locale === 'zh-CN' ? '对话内容' : 'Conversation'" @action="onMessageAction">
      <template #text="{ part }"><QuireMarkdown v-if="part.format === 'markdown'" :content="part.text" :components="expandedCodeComponents" :identity="`${snapshot.conversationId}:${part.id}`" :locale="locale" :status="part.state === 'streaming' ? 'receiving' : part.state === 'stopped' ? 'stopped' : part.state === 'error' ? 'error' : 'complete'" /><QuireTypography v-else class="qk-ai-chat__user-text" variant="body">{{ part.text }}</QuireTypography></template>
      <template #custom="{ part }"><SelectionQuote v-if="part.name === 'selection-quote'" :excerpt="part.fallback" :locale="locale" /><ProcessSteps v-else-if="part.name === 'process-steps'" :sequence="asProcess(part.data)" :locale="locale" /><DocumentReview v-else-if="part.name === 'document-review'" :review="asReview(part.data)" :locale="locale" :diagnostics="controller.options.diagnostics === true"
        :locatable="controller.options.locateChange !== undefined" :resolve-image="controller.options.resolveImage" @decide="controller.decidePreview" @locate="controller.options.locateChange?.(asReview(part.data), $event)" /><QuireTypography v-else variant="body">{{ part.fallback }}</QuireTypography></template>
    </QuireChatMessageList>
    <div class="qk-ai-chat__composer-region" :data-queue-paused="!snapshot.pending && snapshot.queued.length > 0 || undefined">
      <LiveSelection v-if="controller.selectionReference" :source="controller.selectionReference" :locale="locale" @removed="focusComposer" />
      <QuireChatComposer ref="composer" :model-value="snapshot.draft" :label="locale === 'zh-CN' ? '对话输入' : 'AI prompt'" variant="elevated" density="compact" :rows="1"
        :placeholder="locale === 'zh-CN' ? '想写点什么，或修改哪里？' : 'What would you like to write or change?'"
        :busy="generating" :submit-disabled="disconnected || snapshot.pending || snapshot.queued.length > 0"
        @update:model-value="queueCaptureFailed = false; controller.setDraft($event)" @submit="controller.submit()" @stop="controller.stop()">
        <template v-if="snapshot.queued.length" #header>
          <RequestQueue :requests="snapshot.queued" :paused="!snapshot.pending" :locale="locale"
            @edit="withdraw($event, true)" @remove="withdraw($event, false)" @resume="controller.resumeQueue(); focusComposer()" />
        </template>
        <template #tools><AuthorizationSelect :locale="locale" :model-value="snapshot.authorizationMode" :disabled="snapshot.pending" :presentation="controller.options.authorizationPresentation" @update:model-value="controller.selectAuthorizationMode" /></template>
        <template #actions>
          <QuireButton v-if="queueAvailable && generating && snapshot.draft.trim()" size="xs" variant="soft" @click="enqueue">{{ locale === 'zh-CN' ? '排队发送' : 'Queue message' }}</QuireButton>
          <ModelSelect v-else-if="!disconnected" :models="snapshot.models" :model-value="snapshot.selectedModelId" :locale="locale" :disabled="snapshot.pending" @update:model-value="controller.selectModel" />
          <QuireButton v-else-if="controller.options.providerSettings" size="xs" variant="ghost" @click="controller.options.providerSettings.open()"><template #leading><QuireIcon name="link" :size="16" /></template>{{ locale === 'zh-CN' ? '连接 AI 模型' : 'Connect an AI model' }}</QuireButton>
        </template>
        <template v-if="queueAvailable && !generating" #submit>
          <QuireButton size="xs" variant="soft" :disabled="!snapshot.draft.trim()" @click="enqueue">{{ locale === 'zh-CN' ? '排队发送' : 'Queue message' }}</QuireButton>
        </template>
        <template #footer><QuireTypography v-if="queueCaptureFailed && queueAvailable" as="span" variant="helper" role="alert">{{ locale === 'zh-CN' ? '无法记录当前文档位置。请重新选择后排队发送。' : 'Unable to capture the document target. Select it again and retry.' }}</QuireTypography><QuireTypography v-else as="span" variant="helper" class="qk-ai-chat__connection-status qk-ai-chat__secondary" :data-ai-provider-status="controller.options.providerStatus?.state">{{ composerHint }}</QuireTypography></template>
      </QuireChatComposer>
    </div>
  </section>
</template>
