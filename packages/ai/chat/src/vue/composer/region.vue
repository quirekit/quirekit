<script setup lang="ts">
import { compactChat, compactChatCommand } from "../../session/usage/compact";
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { QuireAttachments, QuireButton, QuireChatComposer, QuireChatRichInput, QuireIcon, QuireIconButton, QuireTypography } from "@quirekit/ui/vue";
import type { QuireKitAttachmentActionDetails, QuireKitChatComposerInstance, QuireKitChatInputCandidate, QuireKitChatInputQuery, QuireKitChatInputToken } from "@quirekit/ui";
import type { AiChatAttachment } from "../../attachments/types";
import type { AiChatController, AiChatSnapshot } from "../../types";
import type { AiChatStartTask } from "../../start/types";
import AuthorizationSelect from "../authorization-select.vue";
import ModelSelect from "../model-select.vue";
import ConversationStatus from "../conversations/status.vue";
import RequestQueue from "./queue.vue";
import LiveSelection from "./live-selection.vue";
import type { AiChatReference } from "../../document/types";
import { attachMentions, chatInputCandidates } from "../../composer/mentions";
import { chatSubmission, queueChatDraft } from "../../composer/submission";
import { restoreChatDraft, prepareChatTask } from "../../start/draft";
import { pickerAccept, policy } from "../../attachments/policy";
import { useDraftAttachments } from "./attachments";
import { chatComposerView } from "../../composer/presentation";

const props = defineProps<{
  /** Product-owned controller. */
  readonly controller: AiChatController;
  /** Current controller snapshot. */
  readonly snapshot: AiChatSnapshot;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
  /** Phone screens show touch guidance in place of desktop shortcuts. */
  readonly phone?: boolean;
  /** Taller input for the centred composer of the start page. */
  readonly prominent?: boolean | undefined;
}>();
const emit = defineEmits<{
  /** Opens connection settings in the current workspace language and theme. */
  settings: [];
  /** Preview the locally extracted file without uploading or submitting it. */
  preview: [id: string];
}>();
const zh = computed(() => props.locale === "zh-CN");
const composer = ref<QuireKitChatComposerInstance>();
const richInput = ref<InstanceType<typeof QuireChatRichInput>>();
const modelMenu = ref<{ open(): void }>();
const picker = ref<HTMLInputElement>();
const canCompact = props.controller.options.responder.compact !== undefined;
const files = useDraftAttachments(props.controller, () => props.snapshot, () => props.locale);
// Picked slash commands stay tokens in the draft; the model reads each one's prompt in its place.
const slashTokens = ref<readonly QuireKitChatInputToken[]>([]);
watch(() => props.snapshot.draft, draft => { if (draft === "") slashTokens.value = []; });
const view = computed(() => chatComposerView(props.controller.options, props.snapshot, props.locale, props.phone, props.prominent));
const queueCaptureFailed = ref(false);

/** @param tokens - Commands and explicit file mentions after the edit. */
function updateTokens(tokens: readonly QuireKitChatInputToken[]): void {
  if (view.value.attach) attachMentions(props.snapshot, files, slashTokens.value, tokens);
  slashTokens.value = tokens;
}
/** @param query - Text after a trigger. @param signal - Cancels a superseded lookup. @returns Matching commands or files. */
function slashCandidates(query: QuireKitChatInputQuery, signal: AbortSignal): readonly QuireKitChatInputCandidate[] {
  return chatInputCandidates(props.controller, query, signal, zh.value);
}
/** Sends the draft with its files; they leave the composer once the request is accepted. */
function send(): void {
  if (files.blocked.value || view.value.disconnected) return;
  const draft = props.snapshot.draft;
  const command = compactChatCommand(draft, canCompact, !files.attachments.value.length && !slashTokens.value.length);
  if (command) {
    void compact(command.focus, command.draft);
    return;
  }
  const pending = props.controller.submit(chatSubmission(props.controller.options, props.snapshot, slashTokens.value));
  if (props.controller.getSnapshot().pending) files.clear();
  void pending;
}
/** @param interrupt - Offer text to the current answer before queuing it. */
async function enqueue(interrupt = false): Promise<void> {
  if (files.blocked.value || !view.value.content) return;
  const result = await queueChatDraft(props.controller, props.snapshot, slashTokens.value, files.clear, interrupt);
  if (result === "stale") return;
  queueCaptureFailed.value = result === "failed";
  await focus();
}
/** @param id - Unsent request. @param edit - Whether to return its text to the draft. */
function withdraw(id: string, edit: boolean): void {
  const item = props.snapshot.queued.find(request => request.id === id);
  if (edit && item?.attachments && !files.restore(item.attachments)) return;
  const prompt = props.controller.withdrawQueued(id);
  if (edit && prompt !== undefined) void addToDraft(prompt, undefined, item?.references);
  else void focus();
}
/** @param transfer - Pasted or dropped data. @returns Whether it held files, which the composer then reads. */
function addTransferFiles(transfer: DataTransfer): boolean {
  const list = [...transfer.files];
  if (!list.length) return false;
  void files.add(list).then(focus);
  return true;
}
/** @param event - Change of the hidden file picker. */
function onPicked(event: Event): void {
  const input = event.target as HTMLInputElement;
  const list = [...input.files ?? []];
  input.value = "";
  if (list.length) void files.add(list).then(focus);
}
/** @param details - Card action; removal takes the file out of the draft. */
function onAttachment(details: QuireKitAttachmentActionDetails): void {
  if (details.action === "open") emit("preview", details.attachmentId);
  if (details.action === "remove") { files.remove(details.attachmentId); void focus(); }
}
const compactNotice = ref<string>();
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
/**
 * @param focus - Optional instructions on what to keep.
 * @param draft - Only clear the submitted command if it still matches after the operation.
 */
async function compact(focus?: string, draft?: string): Promise<void> {
  compactNotice.value = undefined;
  const notice = await compactChat(props.controller, props.locale, focus, draft);
  if (!notice) return;
  compactNotice.value = notice;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { compactNotice.value = undefined; }, 4000);
}
onBeforeUnmount(() => clearTimeout(noticeTimer));
/** @param event - Escape after the rich input had a chance to close its own candidate list. */
function cancelFromDraft(event: KeyboardEvent): void {
  if (!view.value.generating || event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.repeat) return;
  event.preventDefault();
  event.stopPropagation();
  props.controller.stop();
}
/** Restore keyboard focus to the input. */
async function focus(): Promise<void> { await nextTick(); (richInput.value ?? composer.value)?.focus({ preventScroll: true }); }
/** @param text - Instruction to append to the editable draft. @param attachments - Files of a failed or stopped turn. @param references - Native mentions. */
async function addToDraft(text: string, attachments?: readonly AiChatAttachment[], references?: readonly AiChatReference[]): Promise<void> {
  if (attachments && !files.restore(attachments)) return;
  slashTokens.value = restoreChatDraft(props.controller, text, slashTokens.value, references);
  await focus();
}
/** @param task - Start page task; its skill starts the appended paragraph, as if picked after `/`. */
async function placeTask(task: Pick<AiChatStartTask, "prompt" | "skill">): Promise<void> {
  slashTokens.value = prepareChatTask(props.controller, task, slashTokens.value);
  await focus();
}
defineExpose({ focus, addToDraft, placeTask, compact, openModelMenu: () => modelMenu.value?.open() });
</script>

<template>
  <div class="qk-ai-chat__composer-region" :data-prominent="prominent || undefined" :data-queue-paused="!snapshot.pending && snapshot.queued.length > 0 || undefined">
    <slot />
    <LiveSelection v-if="controller.selectionReference" :source="controller.selectionReference" :locale="locale" @removed="focus" />
    <QuireChatComposer ref="composer" inline-actions-on-narrow :model-value="snapshot.draft" :label="zh ? '对话输入' : 'AI prompt'" variant="elevated" density="compact" :rows="view.rows"
      :placeholder="view.placeholder" :busy="view.generating" :has-content="files.attachments.value.length > 0"
      :submit-disabled="view.disconnected || snapshot.pending || snapshot.queued.length > 0 || files.blocked.value"
      v-bind="view.attach ? { addTransferFiles } : {}"
      @update:model-value="queueCaptureFailed = false; controller.setDraft($event)" @submit="send" @stop="controller.stop()">
      <template v-if="controller.options.slashCommands || view.attach || controller.options.references" #input="{ value, label, disabled, readOnly, submitMode, updateValue, submit }">
        <QuireChatRichInput ref="richInput" @keydown.esc.exact="cancelFromDraft" :model-value="value" :tokens="slashTokens" :label="label" :submit-mode="submitMode" :rows="view.rows"
          :placeholder="view.placeholder"
          :disabled="disabled" :read-only="readOnly" :resolve-candidates="slashCandidates"
          @update:model-value="updateValue" @update:tokens="updateTokens" @submit="submit()" />
      </template>
      <template v-if="snapshot.queued.length || files.items.value.length" #header>
        <QuireAttachments v-if="files.items.value.length" :items="files.items.value" layout="strip" :label="zh ? '草稿附件' : 'Draft attachments'" @action="onAttachment" />
        <RequestQueue v-if="snapshot.queued.length" :requests="snapshot.queued" :paused="!snapshot.pending" :locale="locale"
          @edit="withdraw($event, true)" @remove="withdraw($event, false)" @resume="controller.resumeQueue(); focus()" />
      </template>
      <template #tools>
        <QuireIconButton v-if="view.attach" :label="view.attachLabel" :title="view.attachLabel" size="xs" variant="ghost"
          data-ai-attach @click="picker?.click()"><QuireIcon name="paperclip" :size="16" /></QuireIconButton>
        <QuireTypography v-if="controller.options.fixedAuthorizationMode" as="span" variant="helper">
          {{ controller.options.authorizationPresentation?.[snapshot.authorizationMode]?.label
            ?? (snapshot.authorizationMode === 'request-approval' ? (zh ? '请求批准' : 'Request approval') : (zh ? '完全访问' : 'Full access')) }}
        </QuireTypography>
        <AuthorizationSelect v-else-if="controller.options.authorizationModeSelection !== false" :locale="locale" :model-value="snapshot.authorizationMode" :disabled="snapshot.pending" :presentation="controller.options.authorizationPresentation" @update:model-value="controller.selectAuthorizationMode" />
      </template>
      <template #actions>
        <template v-if="view.queue && view.generating && view.content">
          <QuireButton v-if="view.steer" size="xs" variant="soft" color="primary" :disabled="files.blocked.value" :title="view.steerTitle" @click="enqueue(true)">{{ view.steerLabel }}</QuireButton>
          <QuireButton size="xs" :disabled="files.blocked.value" :variant="view.steer ? 'ghost' : 'soft'" @click="enqueue()">{{ view.queueLabel }}</QuireButton>
        </template>
        <ModelSelect v-else-if="!view.disconnected && controller.options.modelSelection !== false" ref="modelMenu" :models="snapshot.models" :model-value="snapshot.selectedModelId" :pinned="snapshot.pinnedModelIds"
          :thinking-level="snapshot.thinkingLevel" :locale="locale" :disabled="snapshot.pending" @update:model-value="controller.selectModel"
          @pin="(id, pinned) => controller.pinModel(id, pinned)" @thinking="controller.selectThinkingLevel" />
        <QuireButton v-else-if="view.disconnected && controller.options.providerSettings" size="xs" variant="ghost"
          :aria-label="zh ? '连接 AI 模型' : 'Connect an AI model'" @click="emit('settings')"><template #leading><QuireIcon name="link" :size="16" /></template>{{ zh ? '连接 AI 模型' : phone ? 'Connect' : 'Connect an AI model' }}</QuireButton>
      </template>
      <template v-if="view.queue && !view.generating" #submit>
        <QuireButton size="xs" variant="soft" :disabled="!view.content || files.blocked.value" @click="enqueue()">{{ view.queueLabel }}</QuireButton>
      </template>
      <template #footer>
        <QuireTypography v-if="queueCaptureFailed && view.queue" as="span" variant="helper" role="alert">{{ view.failure }}</QuireTypography>
        <QuireButton v-else-if="files.reading.value" size="xs" variant="text" @click="files.cancel()">{{ files.notice.value }} · {{ zh ? '取消' : 'Cancel' }}</QuireButton>
        <QuireTypography v-else-if="files.notice.value" as="span" variant="helper" role="alert" class="qk-ai-chat__attachment-notice" data-ai-attachment-notice>{{ files.notice.value }}</QuireTypography>
        <QuireTypography v-else as="span" variant="helper" class="qk-ai-chat__connection-status qk-ai-chat__secondary" :data-ai-provider-status="controller.options.providerStatus?.state">{{ view.hint }}</QuireTypography>
      </template>
    </QuireChatComposer>
    <input v-if="view.attach" ref="picker" type="file" multiple hidden :aria-label="view.pickLabel"
      :accept="pickerAccept(policy(controller.options.attachments))" @change="onPicked" />
    <ConversationStatus :controller="controller" :snapshot="snapshot" :locale="locale" :notice="compactNotice" @compact="compact" />
  </div>
</template>
