<script setup lang="ts">
import type { AiChatOutcome } from "../document/types";
import { computed, nextTick, onBeforeUnmount, ref, shallowRef } from "vue";
import { continuation } from "../session/continuation";
import { QuireChatMessageList, QuireThemeProvider, QuireIcon, QuireIconButton, QuireScrollArea, QuireSpace, QuireTypography, useQuireKitTheme } from "@quirekit/ui/vue";
import { defaultTheme, type QuireKitChatActionDetails } from "@quirekit/ui";
import { expandedCodeComponents, QuireMarkdown } from "@quirekit/incremark/vue";
import type { AiChatController, AiChatExecutionTraceEntry, AiChatReview } from "../types";
import type { AiChatLayout } from "../mount/types";
import type { AiChatStartTask, AiChatStartTemplate } from "../start/types";
import DocumentResult from "./document/result.vue";
import DocumentReferences from "./document/references.vue";
import DocumentReview from "./document-review.vue";
import ConversationSwitcher from "./conversations/switcher.vue";
import ConversationSidebar from "./conversations/sidebar.vue";
import { usePhoneChat } from "./layout/phone";
import LayoutMenu from "./layout/menu.vue";
import ResizeHandle from "./layout/resize.vue";
import StartPage from "./start/start.vue";
import ConversationLibrary from "./document/library.vue";
import SourceList from "./document/sources.vue";
import FilePreview from "./composer/file-preview.vue";
import ComposerRegion from "./composer/region.vue";
import { projectChatMessages } from "./projection";
import SelectionQuote from "./composer/selection-quote.vue";
import SteerNote from "./composer/steer-note.vue";
import ProcessSteps from "./process/steps.vue";
import TaskProgress from "./process/tasks.vue";
import TaskUsage from "./usage/task.vue";
import type { ProcessSequence } from "./process/types";

const props = withDefaults(defineProps<{
  /** Product-owned controller; mounting never owns its lifetime. */
  readonly controller: AiChatController;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
  /** Where the host placed the workspace. */
  readonly layout?: AiChatLayout;
  /** Layouts the host arranges; the menu shows for two or more. */
  readonly layouts?: readonly AiChatLayout[];
}>(), { layout: "side", layouts: () => [] });
const emit = defineEmits<{
  /** Hide this surface while preserving its session. */ close: [];
  /** Ask the host for another layout. */ layout: [layout: AiChatLayout];
}>();
const slots = defineSlots<{
  /** Document actions on the welcome screen and above the composer during a conversation. */
  suggestions?: () => unknown;
  /** Host-owned details of one assistant answer. @param context Serialized data returned with that answer. */
  detail?: (context: { readonly data: unknown }) => unknown;
}>();
const snapshot = shallowRef(props.controller.getSnapshot());
const unsubscribe = props.controller.subscribe(value => { snapshot.value = value; });
onBeforeUnmount(unsubscribe);
// Draft keystrokes and model selection publish snapshots but do not change any transcript facts.
const history = computed(() => snapshot.value.messages);
const reviews = computed(() => snapshot.value.reviews);
const outcome = computed(() => snapshot.value.outcome);
const checkpoints = computed(() => snapshot.value.checkpoints);
const documentEvents = computed(() => snapshot.value.documentEvents);
// Each offer is a boolean, so draft keystrokes that publish snapshots do not project the transcript again.
const canSwitchModel = computed(() => snapshot.value.models.length > 1);
const canBranch = computed(() => snapshot.value.conversations !== undefined);
const canCompact = props.controller.options.responder.compact !== undefined;
const messages = computed(() => projectChatMessages({ messages: history.value, reviews: reviews.value, documentEvents: documentEvents.value, outcome: outcome.value, checkpoints: checkpoints.value }, props.locale,
  { resume: true, switchModel: canSwitchModel.value, compact: canCompact, branch: canBranch.value, detailRenderer: !!slots.detail }));
const filePreview = ref<InstanceType<typeof FilePreview>>();
const theme = useQuireKitTheme();
const { anchor, panel, phone, visible, target } = usePhoneChat();
const layout = computed(() => phone.value ? "side" : props.layout);

/** Show the destination only after the editor successfully resolved the reference. */
function showDocument(): void { if (phone.value) emit("close"); }

/** The settings surface is a separate application, so capture the workspace context on each open. */
function openSettings(): void {
  props.controller.options.providerSettings?.open({ theme: theme?.value ?? defaultTheme, locale: props.locale });
}

const composer = ref<InstanceType<typeof ComposerRegion>>();
// The wide layouts list conversations beside the transcript instead of in the title's popover.
const listed = computed(() => layout.value !== "side" && snapshot.value.conversations !== undefined);
const startPage = computed(() => {
  const page = props.controller.options.startPage;
  return typeof page === "function" ? page(props.locale) : page;
});
const disconnected = computed(() => props.controller.options.providerStatus?.state === "local" || props.controller.options.providerStatus?.state === "fallback");

/** @param event - Key pressed inside the workspace; Cmd/Ctrl + / switches to the next favorite model. */
function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape" && visible.value && !event.defaultPrevented) {
    event.preventDefault();
    event.stopPropagation();
    emit("close");
    return;
  }
  if (event.key !== "/" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || disconnected.value) return;
  event.preventDefault();
  props.controller.cycleModel();
}
/** @param task - Picked start task. */
function onTask(task: AiChatStartTask): void { void composer.value?.placeTask(task); }
/** @param template - Picked template; its words wait in the draft for the person to complete. */
function onTemplate(template: AiChatStartTemplate): void { void composer.value?.placeTask({ prompt: template.prompt }); }
/** @param id - Answer to resume. @param step - Optional selected helper or plan item. */
function resume(id: string, step?: string): void {
  const index = history.value.findIndex(message => message.id === id);
  const answer = history.value[index];
  const prompt = history.value[index - 1];
  if (prompt?.role === "user" && answer?.role === "assistant") {
    void composer.value?.addToDraft(continuation(answer, prompt.content, props.locale === "zh-CN", step), prompt.attachments, prompt.references);
  }
}
/** Restore the user message paired with the chosen failed or stopped answer.
 * @param action - Message-scoped user intent.
 */
function onMessageAction(action: QuireKitChatActionDetails): void {
  if (action.actionId === "resume" && action.messageId) return resume(action.messageId);
  if (action.actionId === "branch") { if (action.messageId) void props.controller.branchConversation(action.messageId); return; }
  if (action.actionId === "compact") { void composer.value?.compact(); return; }
  if (action.actionId !== "restore-prompt" && action.actionId !== "retry-other-model") return;
  const index = history.value.findIndex(message => message.id === action.messageId);
  const prompt = history.value[index - 1];
  if (prompt?.role === "user") void composer.value?.addToDraft(prompt.content, prompt.attachments, prompt.references);
  // The request waits in the draft while another model is picked; sending it is the person's step.
  if (action.actionId === "retry-other-model") void nextTick(() => composer.value?.openModelMenu());
}
/** @param value - SDK review projection carried through a public custom Part. @returns Typed review. */
function asReview(value: unknown): AiChatReview { return value as AiChatReview; }
/** @param value - First-party sequence carried by the custom Part. @returns Ordered process steps. */
function asProcess(value: unknown): ProcessSequence { return value as ProcessSequence; }
/** @param value - Terminal trace carried by the usage part. @returns The task's accounting. */
function asTask(value: unknown): AiChatExecutionTraceEntry { return value as AiChatExecutionTraceEntry; }
/** Puts the keyboard focus in the shared composer. */
function focusComposer(): void { if (!phone.value) void composer.value?.focus(); }
defineExpose({ focusComposer, phone });
</script>

<template>
  <span ref="anchor" class="qk-ai-chat__mount-anchor" aria-hidden="true"></span>
  <Teleport :to="target" :disabled="!visible">
  <QuireThemeProvider :theme="theme ?? defaultTheme">
  <section v-show="!phone || visible" ref="panel" class="qk-ai-chat" :data-phone="visible || undefined"
    :role="visible ? 'dialog' : undefined" :aria-modal="visible || undefined" :tabindex="visible ? -1 : undefined" :data-layout="layout" :data-listed="listed || undefined" :data-empty="!messages.length || undefined"
    data-ai-chat-workspace="true" data-qk-devtools-ignore-interactions aria-label="Quire AI" @keydown="onKeydown">
    <ResizeHandle v-if="!phone" :layout="layout" :locale="locale" />
    <ConversationSidebar v-if="listed" :conversations="snapshot.conversations!" :current-id="snapshot.conversationId" :disabled="snapshot.pending" :locale="locale"
      @create="controller.reset()" @open="controller.openConversation($event)" @rename="(id, title) => controller.renameConversation(id, title)"
      @pin="(id, pinned) => controller.pinConversation(id, pinned)" @remove="controller.removeConversation($event)" />
    <div class="qk-ai-chat__main">
      <header class="qk-ai-chat__header">
        <QuireSpace class="qk-ai-chat__bar" block justify="between" :gap="phone ? 0 : 'inline'" :wrap="false">
          <QuireIconButton v-if="phone" class="qk-ai-chat__back" variant="text" size="xl"
            :label="locale === 'zh-CN' ? '返回文档' : 'Back to document'" @click="emit('close')">
            <QuireIcon name="chevronLeft" :size="20" />
          </QuireIconButton>
          <QuireTypography v-if="listed" as="h2" variant="control" class="qk-ai-chat__heading">{{ snapshot.conversationTitle || (locale === 'zh-CN' ? '新对话' : 'New conversation') }}</QuireTypography>
          <ConversationSwitcher v-else-if="snapshot.conversations" :phone="phone" :conversations="snapshot.conversations" :current-id="snapshot.conversationId"
            :title="snapshot.conversationTitle" :disabled="snapshot.pending" :locale="locale"
            @open="controller.openConversation($event)" @rename="(id, title) => controller.renameConversation(id, title)"
            @pin="(id, pinned) => controller.pinConversation(id, pinned)" @remove="controller.removeConversation($event)" />
          <div v-else class="qk-ai-chat__identity">
            <QuireIcon name="bot" :size="20" />
            <QuireTypography as="span" variant="control">{{ controller.options.title ?? 'Quire AI' }}</QuireTypography>
          </div>
          <QuireSpace class="qk-ai-chat__header-actions" :gap="0" :wrap="false">
            <ConversationLibrary :controller="controller" :locale="locale" :snapshot="snapshot" @preview="filePreview?.preview($event)" @attach="composer?.addToDraft('', [$event])" />
            <QuireIconButton v-for="action in controller.options.headerActions ?? []" :key="action.id" :label="action.labelForLocale?.(locale) ?? action.label" :title="action.labelForLocale?.(locale) ?? action.label" size="sm" variant="ghost" @click="action.run({ theme: theme ?? defaultTheme, locale })"><QuireIcon :name="action.icon" :size="16" /></QuireIconButton>
            <QuireIconButton v-if="controller.options.providerSettings" :label="locale === 'zh-CN' ? '配置 AI 连接' : 'Configure AI connection'" :title="locale === 'zh-CN' ? '配置 AI 连接' : 'Configure AI connection'" size="sm" variant="ghost" @click="openSettings"><QuireIcon name="settings" :size="16" /></QuireIconButton>
            <QuireIconButton v-if="!listed" :label="locale === 'zh-CN' ? '新对话' : 'New conversation'" :title="locale === 'zh-CN' ? '新对话' : 'New conversation'" size="sm" variant="ghost" @click="controller.reset()"><QuireIcon name="messageSquarePlus" :size="16" /></QuireIconButton>
            <LayoutMenu v-if="!phone && layouts.length > 1" :model-value="layout" :layouts="layouts" :locale="locale" @update:model-value="emit('layout', $event)" />
            <span v-if="!phone" class="qk-ai-chat__header-divider" aria-hidden="true"></span>
            <QuireIconButton v-if="!phone" inline class="qk-panel-close" :label="locale === 'zh-CN' ? '关闭' : 'Close'" :title="locale === 'zh-CN' ? '关闭' : 'Close'" @click="emit('close')"><QuireIcon name="close" :size="16" /></QuireIconButton>
          </QuireSpace>
        </QuireSpace>
      </header>
      <QuireScrollArea v-if="!messages.length" class="qk-ai-chat__welcome-area" content-class="qk-ai-chat__welcome-content"
        :label="locale === 'zh-CN' ? '文档助手' : 'Document assistant'">
        <StartPage :page="startPage" :locale="locale" :layout="layout" @task="onTask" @template="onTemplate">
          <template v-if="layout !== 'side'" #composer><ComposerRegion ref="composer" @settings="openSettings" @preview="filePreview?.preview($event)" :controller="controller" :snapshot="snapshot" :locale="locale" prominent /></template>
          <template #suggestions><slot name="suggestions" /></template>
        </StartPage>
      </QuireScrollArea>
      <QuireChatMessageList v-else :messages="messages" :conversation-id="snapshot.conversationId" height="100%"
        :label="locale === 'zh-CN' ? '对话内容' : 'Conversation'" @action="onMessageAction"
        @attachment-action="filePreview?.preview($event.attachmentId)"
        @question-draft-change="controller.answerQuestion($event.partId, $event.answers, true)"
        @question-submit="controller.answerQuestion($event.partId, $event.answers)">
        <template #text="{ part }"><QuireMarkdown v-if="part.format === 'markdown'" :content="part.text" :components="expandedCodeComponents" :identity="`${snapshot.conversationId}:${part.id}`" :locale="locale" :status="part.state === 'streaming' ? 'receiving' : part.state === 'stopped' ? 'stopped' : part.state === 'error' ? 'error' : 'complete'" /><QuireTypography v-else class="qk-ai-chat__user-text" variant="body">{{ part.text }}</QuireTypography></template>
        <template #custom="{ part }"><SelectionQuote v-if="part.name === 'selection-quote'" :excerpt="part.fallback" :locale="locale" /><SteerNote v-else-if="part.name === 'steer'" :text="String(part.data)" :locale="locale" /><SteerNote v-else-if="part.name === 'compaction'" compaction :text="locale === 'zh-CN' ? '较早的对话已压缩成摘要，模型带着摘要继续' : 'Earlier messages were summarized; the model continues from the summary'" :locale="locale" /><ProcessSteps v-else-if="part.name === 'process-steps'" :sequence="asProcess(part.data)" :locale="locale" /><DocumentReview v-else-if="part.name === 'document-review'" :review="asReview(part.data)" :locale="locale" :diagnostics="controller.options.diagnostics === true"
          :locatable="controller.options.locateChange !== undefined" :resolve-image="controller.options.resolveImage" @decide="controller.decidePreview" @locate="controller.options.locateChange?.(asReview(part.data), $event); showDocument()" />
          <SourceList v-else-if="part.name === 'sources'" :data="part.data" :locale="locale" @preview="(id, page, line, picture) => filePreview?.preview(id, page, line, picture)" @resume="resume" />
          <TaskProgress v-else-if="part.name === 'task-progress'" :controller="controller" @resume="resume" :data="part.data" :locale="locale" /><TaskUsage v-else-if="part.name === 'task-usage'" :task="asTask(part.data)" :locale="locale" />
          <DocumentReferences v-else-if="part.name === 'document-references'" :data="part.data" :locale="locale" :source="controller.options.references" @located="showDocument" />
          <DocumentResult v-else-if="part.name === 'document-result' && snapshot.outcome" :key="part.id" :result="part.data as AiChatOutcome"
            :controller="controller" :snapshot="snapshot" :locale="locale" @draft="composer?.addToDraft($event)" @located="showDocument" />
          <slot v-else-if="part.name === 'assistant-detail'" name="detail" :data="part.data" />
          <QuireTypography v-else variant="body">{{ part.fallback }}</QuireTypography>
        </template>
      </QuireChatMessageList>
      <ComposerRegion v-if="layout === 'side' || messages.length" ref="composer" :phone="phone" @settings="openSettings" @preview="filePreview?.preview($event)" :controller="controller" :snapshot="snapshot" :locale="locale">
        <slot v-if="messages.length" name="suggestions" />
      </ComposerRegion>
    </div>
    <FilePreview ref="filePreview" :key="snapshot.conversationId" :snapshot="snapshot" :locale="locale" />
  </section>
  </QuireThemeProvider>
  </Teleport>
</template>
