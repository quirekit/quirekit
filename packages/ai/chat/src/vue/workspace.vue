<script setup lang="ts">
import { chatHeaderActions } from "../session/choices/tools";
import { conversationLabels, conversationPresentation } from "../session/choices/conversations";
import type { AiChatOutcome } from "../document/types";
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { chatMarkdownStatus } from "../transcript/content";
import { runChatMessageAction } from "../transcript/interaction";
import { QuireChatMessageList, QuireThemeProvider, QuireIcon, QuireIconButton, QuireScrollArea, QuireSpace, QuireTypography, useQuireKitTheme } from "@quirekit/ui/vue";
import { defaultTheme, type QuireKitChatActionDetails } from "@quirekit/ui";
import { expandedCodeComponents, QuireMarkdown } from "@quirekit/incremark/vue";
import type { AiChatController, AiChatExecutionTraceEntry, AiChatHeaderAction, AiChatReview } from "../types";
import type { AiChatLayout } from "../mount/types";
import type { AiChatCompaction } from "../conversations/types";
import type { AiChatStartTask, AiChatStartTemplate } from "../start/types";
import DocumentResult from "./document/result.vue";
import DocumentReferences from "./document/references.vue";
import { chatReviewDraft } from "../transcript/review/presentation";
import DocumentReview from "./document-review.vue";
import { describeReviewOutcome } from "../transcript/review/outcome";
import ConversationSwitcher from "./conversations/switcher.vue";
import ConversationSidebar from "./conversations/sidebar.vue";
import { usePhoneChat } from "./layout/phone";
import HeaderMenu from "./layout/header-menu.vue";
import ResizeHandle from "./layout/resize.vue";
import StartPage from "./start/start.vue";
import ConversationFiles from "./document/files.vue";
import AnswerPreferences from "./document/preferences.vue";
import UsageDialog from "./usage/dialog.vue";
import CompactionMarker from "./compaction/marker.vue";
import SourceList from "./document/sources.vue";
import FilePreview from "./composer/file-preview.vue";
import ComposerRegion from "./composer/region.vue";
import { chatWorkspaceShortcut } from "../composer/presentation";
import { projectChatMessages } from "../transcript/projection";
import SelectionQuote from "./composer/selection-quote.vue";
import SteerNote from "./composer/steer-note.vue";
import ProcessSteps from "./process/steps.vue";
import TaskProgress from "./process/tasks.vue";
import TaskUsage from "./usage/task.vue";
import type { ProcessSequence } from "../transcript/process/types";

const props = withDefaults(defineProps<{
  /** Product-owned controller; mounting never owns its lifetime. */
  readonly controller: AiChatController;
  /** Host draft UI keyed by one tool invocation. */
  readonly operationResult?: import("../mount/types").AiChatOperationResult | undefined;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
  /** Where the host placed the workspace. */
  readonly layout?: AiChatLayout;
  /** Whole start page or only the message box before the first message. */
  readonly startView?: import("../mount/types").AiChatStartView;
  /** Layouts the host arranges; the menu shows for two or more. */
  readonly layouts?: readonly AiChatLayout[];
}>(), { layout: "side", startView: "page", layouts: () => [] });
const emit = defineEmits<{
  /** Hide this surface while preserving its session. */ close: [];
  /** Ask the host for another layout. */ layout: [layout: AiChatLayout];
}>();
const slots = defineSlots<{
  /** Document actions on the welcome screen and above the composer during a conversation. */
  suggestions?: () => unknown;
  /** The assistant's portrait before the title; phones show the back button there. */
  avatar?: () => unknown;
  /** Host-owned details of one assistant answer. @param context Serialized data returned with that answer. */
  detail?: (context: { readonly data: unknown }) => unknown;
}>();
const snapshot = shallowRef(props.controller.getSnapshot());
const unsubscribe = props.controller.subscribe(value => { snapshot.value = value; });
onBeforeUnmount(unsubscribe);
// Draft keystrokes and model selection publish snapshots but do not change any transcript facts.
/** @param target - Mounted message slot. The host keeps ownership of the card across list updates. */
function placeResult(target: unknown): void {
  const element = props.operationResult?.element;
  if (target instanceof HTMLElement && element && element.parentNode !== target) target.append(element);
}
const history = computed(() => snapshot.value.messages);
const reviews = computed(() => snapshot.value.reviews);
const outcome = computed(() => snapshot.value.outcome);
const checkpoints = computed(() => snapshot.value.checkpoints);
const documentEvents = computed(() => snapshot.value.documentEvents);
// Each offer is a boolean, so draft keystrokes that publish snapshots do not project the transcript again.
const canSwitchModel = computed(() => props.controller.options.modelSelection !== false && snapshot.value.models.length > 1);
const canBranch = computed(() => snapshot.value.conversations !== undefined);
const canCompact = props.controller.options.responder.compact !== undefined;
const messages = computed(() => projectChatMessages({ messages: history.value, reviews: reviews.value, documentEvents: documentEvents.value, outcome: outcome.value, checkpoints: checkpoints.value }, props.locale,
  { resume: true, switchModel: canSwitchModel.value, compact: canCompact, branch: canBranch.value, tools: props.controller.options.tools, detailRenderer: !!slots.detail, resultOperation: props.operationResult?.operationId }));
// Only the newest attempt in the last answer can be started again.
const latestCompaction = computed(() => history.value.at(-1)?.parts?.filter(part => part.kind === "compaction").at(-1)?.id);
const list = ref<InstanceType<typeof QuireChatMessageList>>();
// A compaction the person starts reports at the end of the conversation, wherever they were reading.
watch(() => snapshot.value.compacting, compacting => { if (compacting) list.value?.scrollToLatest(); }, { flush: "post" });
const filePreview = ref<InstanceType<typeof FilePreview>>();
const theme = useQuireKitTheme();
// The host page keeps its own welcome around the message box until the conversation starts.
const composerOnly = computed(() => props.startView === "composer" && !messages.value.length);
const { anchor, panel, phone, visible, target } = usePhoneChat(() => composerOnly.value);
const directory = computed(() => conversationPresentation(props.layout, phone.value, snapshot.value, props.locale));
const layout = computed(() => directory.value.layout);

/** Show the destination only after the editor successfully resolved the reference. */
function showDocument(): void { if (phone.value) emit("close"); }

/** The settings surface is a separate application, so capture the workspace context on each open. */
function openSettings(): void {
  props.controller.options.providerSettings?.open({ theme: theme?.value ?? defaultTheme, locale: props.locale });
}

const composer = ref<InstanceType<typeof ComposerRegion>>();
const dialog = ref<"files" | "usage" | "preferences">();
/** @param name - Dialog. @param open - Whether it shows. */
function showDialog(name: "files" | "usage" | "preferences", open: boolean): void { dialog.value = open ? name : undefined; }
/** @param action - Host action to run with the workspace's appearance. */
function runAction(action: AiChatHeaderAction): void { action.run({ theme: theme?.value ?? defaultTheme, locale: props.locale }); }
// The wide layouts list conversations beside the transcript instead of in the title's popover.
const listed = computed(() => directory.value.listed);
const startPage = computed(() => {
  const page = props.controller.options.startPage;
  return typeof page === "function" ? page(props.locale) : page;
});
const headerActions = computed(() => chatHeaderActions(props.controller.options));

/** @param event - Key pressed inside the workspace; Cmd/Ctrl + / switches to the next favorite model. */
function onKeydown(event: KeyboardEvent): void {
  const action = chatWorkspaceShortcut(event, visible.value, headerActions.value.disconnected);
  if (!action) return;
  event.preventDefault();
  if (action === "close") {
    event.stopPropagation();
    emit("close");
  } else props.controller.cycleModel();
}
/** @param task - Picked start task. */
function onTask(task: AiChatStartTask): void { void composer.value?.placeTask(task); }
/** @param template - Picked template; its words wait in the draft for the person to complete. */
function onTemplate(template: AiChatStartTemplate): void { void composer.value?.placeTask({ prompt: template.prompt }); }
/** @param id - Answer to resume. @param step - Optional selected helper or plan item. */
function resume(id: string, step?: string): void {
  onMessageAction({ messageId:id, actionId:"resume" }, step);
}
/** @param action - Message-scoped intent. @param step - Optional task chosen within an answer. */
function onMessageAction(action: QuireKitChatActionDetails, step?: string): void {
  const owner = composer.value;
  if (!owner) return;
  runChatMessageAction(props.controller, props.locale, action, {
    addToDraft:owner.addToDraft, compact:owner.compact,
    openModelMenu:() => { void nextTick(() => { if (composer.value === owner) owner.openModelMenu(); }); }
  }, step);
}
/** @param value - SDK review projection carried through a public custom Part. @returns Typed review. */
function asReview(value: unknown): AiChatReview { return value as AiChatReview; }
/** @param value - First-party sequence carried by the custom Part. @returns Ordered process steps. */
function asProcess(value: unknown): ProcessSequence { return value as ProcessSequence; }
/** @param value - Terminal trace carried by the usage part. @returns The task's accounting. */
function asTask(value: unknown): AiChatExecutionTraceEntry { return value as AiChatExecutionTraceEntry; }
/** @param value - Compaction carried by its marker. @returns Its state, absent on older markers. */
function asCompaction(value: unknown): AiChatCompaction | undefined { return value as AiChatCompaction | undefined; }
/** Drafts the request for an edit that was not written, leaving the person to send it. */
function redoEdit(): void {
  void composer.value?.addToDraft(chatReviewDraft(props.locale));
}
/** Puts the keyboard focus in the shared composer. */
function focusComposer(): void { if (!phone.value) void composer.value?.focus(); }
defineExpose({ focusComposer, phone });
</script>

<template>
  <span ref="anchor" class="qk-ai-chat__mount-anchor" aria-hidden="true"></span>
  <Teleport :to="target" :disabled="!visible">
  <QuireThemeProvider :theme="theme ?? defaultTheme">
  <section :hidden="phone && !visible && !composerOnly" ref="panel" class="qk-ai-chat" :data-phone="visible || undefined"
    :role="visible ? 'dialog' : undefined" :aria-modal="visible || undefined" :tabindex="visible ? -1 : undefined" :data-layout="layout" :data-listed="listed || undefined" :data-empty="!messages.length || undefined" :data-start-view="composerOnly ? 'composer' : undefined"
    data-ai-chat-workspace="true" data-qk-devtools-ignore-interactions aria-label="Quire AI" @keydown="onKeydown">
    <ResizeHandle v-if="!phone && !composerOnly" :layout="layout" :locale="locale" />
    <ConversationSidebar v-if="listed && !composerOnly" :conversations="snapshot.conversations!" :current-id="snapshot.conversationId" :disabled="snapshot.pending" :locale="locale"
      @create="controller.reset()" @open="controller.openConversation($event)" @rename="(id, title) => controller.renameConversation(id, title)"
      @pin="(id, pinned) => controller.pinConversation(id, pinned)" @remove="controller.removeConversation($event)" />
    <div class="qk-ai-chat__main">
      <header v-if="!composerOnly" class="qk-ai-chat__header">
        <QuireSpace class="qk-ai-chat__bar" block justify="between" :gap="phone ? 0 : 'inline'" :wrap="false">
          <QuireIconButton v-if="phone" class="qk-ai-chat__back" variant="text" size="xl"
            :label="locale === 'zh-CN' ? '返回文档' : 'Back to document'" @click="emit('close')">
            <QuireIcon name="chevronLeft" :size="20" />
          </QuireIconButton>
          <span v-if="slots.avatar && !phone" class="qk-ai-chat__avatar"><slot name="avatar" /></span>
          <QuireTypography v-if="listed" as="h2" variant="control" class="qk-ai-chat__heading">{{ directory.title }}</QuireTypography>
          <ConversationSwitcher v-else-if="snapshot.conversations" :switch-label="directory.switchLabel" :conversations="snapshot.conversations" :current-id="snapshot.conversationId"
            :title="directory.title" :disabled="snapshot.pending" :locale="locale"
            @open="controller.openConversation($event)" @rename="(id, title) => controller.renameConversation(id, title)"
            @pin="(id, pinned) => controller.pinConversation(id, pinned)" @remove="controller.removeConversation($event)" />
          <div v-else class="qk-ai-chat__identity">
            <QuireIcon name="bot" :size="20" />
            <QuireTypography as="span" variant="control">{{ controller.options.title ?? 'Quire AI' }}</QuireTypography>
          </div>
          <QuireSpace class="qk-ai-chat__header-actions" :gap="0" :wrap="false">
            <!-- Pinned host actions, and a host's own recovery such as reconnecting, stay one step away. -->
            <QuireIconButton v-for="action in headerActions.pinned" :key="action.id" :label="action.labelForLocale?.(locale) ?? action.label" :title="action.labelForLocale?.(locale) ?? action.label" size="sm" variant="ghost" @click="runAction(action)"><QuireIcon :name="action.icon" :size="16" /></QuireIconButton>
            <QuireIconButton v-if="!listed" :label="conversationLabels(locale).fresh" :title="conversationLabels(locale).fresh" size="sm" variant="ghost" @click="controller.reset()"><QuireIcon name="plus" :size="16" /></QuireIconButton>
            <HeaderMenu :actions="headerActions.menu" :configurable="controller.options.providerSettings !== undefined" :layout="layout" :layouts="phone ? [] : layouts" :locale="locale"
              @files="showDialog('files', true)" @usage="showDialog('usage', true)" @preferences="showDialog('preferences', true)" @settings="openSettings" @action="runAction" @update:layout="emit('layout', $event)" />
            <QuireIconButton v-if="!phone" inline class="qk-panel-close" :label="locale === 'zh-CN' ? '关闭' : 'Close'" :title="locale === 'zh-CN' ? '关闭' : 'Close'" @click="emit('close')"><QuireIcon name="close" :size="16" /></QuireIconButton>
          </QuireSpace>
        </QuireSpace>
      </header>
      <QuireScrollArea v-if="!messages.length && !composerOnly" class="qk-ai-chat__welcome-area" content-class="qk-ai-chat__welcome-content"
        :label="locale === 'zh-CN' ? '文档助手' : 'Document assistant'">
        <StartPage :page="startPage" :locale="locale" :layout="layout" @task="onTask" @template="onTemplate">
          <template v-if="layout !== 'side'" #composer><ComposerRegion ref="composer" @settings="openSettings" @preview="filePreview?.preview($event)" :controller="controller" :snapshot="snapshot" :locale="locale" prominent /></template>
          <template #suggestions><slot name="suggestions" /></template>
        </StartPage>
      </QuireScrollArea>
      <QuireChatMessageList v-else-if="messages.length" ref="list" :messages="messages" :conversation-id="snapshot.conversationId" height="100%"
        :label="locale === 'zh-CN' ? '对话内容' : 'Conversation'" @action="onMessageAction"
        @attachment-action="filePreview?.preview($event.attachmentId)"
        @question-draft-change="controller.answerQuestion($event.partId, $event.answers, true)"
        @question-submit="controller.answerQuestion($event.partId, $event.answers)">
        <template #text="{ part }"><QuireMarkdown v-if="part.format === 'markdown'" :content="part.text" :components="expandedCodeComponents" :identity="`${snapshot.conversationId}:${part.id}`" :locale="locale" :status="chatMarkdownStatus(part.state)" /><QuireTypography v-else class="qk-ai-chat__user-text" variant="body">{{ part.text }}</QuireTypography></template>
        <template #custom="{ part }"><SelectionQuote v-if="part.name === 'selection-quote'" :excerpt="part.fallback" :locale="locale" /><SteerNote v-else-if="part.name === 'steer'" :text="String(part.data)" :locale="locale" /><CompactionMarker v-else-if="part.name === 'compaction'" :compaction="asCompaction(part.data)" :locale="locale" :stoppable="snapshot.compacting === true"
          :retryable="canCompact && !snapshot.pending && part.id === latestCompaction" @stop="controller.stop()" @retry="composer?.compact()" /><ProcessSteps v-else-if="part.name === 'process-steps'" :sequence="asProcess(part.data)" :locale="locale" :unfolded="controller.options.openProcess === true && snapshot.pending && asProcess(part.data).messageId === snapshot.messages.at(-1)?.id" /><DocumentReview v-else-if="part.name === 'document-review'" :review="asReview(part.data)" :locale="locale" :diagnostics="controller.options.diagnostics === true"
          :outcome="describeReviewOutcome(asReview(part.data), snapshot.documentEvents, controller.options.document, locale)" @redo="redoEdit"
          :locatable="controller.options.locateChange !== undefined" :resolve-image="controller.options.resolveImage" @decide="controller.decidePreview" @locate="controller.options.locateChange?.(asReview(part.data), $event); showDocument()" />
          <SourceList v-else-if="part.name === 'sources'" :data="part.data" :locale="locale" @preview="(id, page, line, picture) => filePreview?.preview(id, page, line, picture)" @resume="resume" />
          <TaskProgress v-else-if="part.name === 'task-progress'" :controller="controller" @resume="resume" :data="part.data" :locale="locale" /><TaskUsage v-else-if="part.name === 'task-usage'" :task="asTask(part.data)" :locale="locale" :tools="controller.options.tools" />
          <DocumentReferences v-else-if="part.name === 'document-references'" :data="part.data" :locale="locale" :source="controller.options.references" @located="showDocument" />
          <DocumentResult v-else-if="part.name === 'document-result' && snapshot.outcome" :key="part.id" :result="part.data as AiChatOutcome"
            :controller="controller" :snapshot="snapshot" :locale="locale" @draft="composer?.addToDraft($event)" @located="showDocument" />
          <div v-else-if="part.name === 'operation-result' && part.data === operationResult?.operationId" :ref="placeResult" />
          <slot v-else-if="part.name === 'assistant-detail'" name="detail" :data="part.data" />
          <QuireTypography v-else variant="body">{{ part.fallback }}</QuireTypography>
        </template>
      </QuireChatMessageList>
      <ComposerRegion v-if="layout === 'side' || messages.length || composerOnly" ref="composer" :phone="phone" @settings="openSettings" @preview="filePreview?.preview($event)" :controller="controller" :snapshot="snapshot" :locale="locale">
        <slot v-if="messages.length" name="suggestions" />
      </ComposerRegion>
    </div>
    <ConversationFiles :open="dialog === 'files'" :controller="controller" :locale="locale" :snapshot="snapshot" @update:open="showDialog('files', $event)" @preview="filePreview?.preview($event)" @attach="composer?.addToDraft('', [$event])" />
    <UsageDialog :open="dialog === 'usage'" :controller="controller" :locale="locale" :snapshot="snapshot" @update:open="showDialog('usage', $event)" @compact="composer?.compact()" />
    <AnswerPreferences :open="dialog === 'preferences'" :controller="controller" :locale="locale" @update:open="showDialog('preferences', $event)" />
    <FilePreview ref="filePreview" :key="snapshot.conversationId" :snapshot="snapshot" :locale="locale" />
  </section>
  </QuireThemeProvider>
  </Teleport>
</template>
