<script setup lang="ts">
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
import { attachMentions, chosenReferences, fileCandidates, recoveredReferences } from "./mentions";
import { expandSlashCommands } from "./slash";
import { pickerAccept, policy } from "../../attachments/policy";
import { useDraftAttachments } from "./attachments";
import { composerHint, composerPlaceholder } from "./hint";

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
const canSteer = computed(() => props.controller.options.responder.steer !== undefined);
const canAttach = computed(() => props.controller.options.attachments !== false);
const canCompact = props.controller.options.responder.compact !== undefined;
const selectedModel = computed(() => props.snapshot.models.find(model => model.id === props.snapshot.selectedModelId));
const files = useDraftAttachments(props.controller, () => props.snapshot, () => selectedModel.value, () => props.locale);
// Picked slash commands stay tokens in the draft; the model reads each one's prompt in its place.
const slashTokens = ref<readonly QuireKitChatInputToken[]>([]);
watch(() => props.snapshot.draft, draft => { if (draft === "") slashTokens.value = []; });
const disconnected = computed(() => props.controller.options.providerStatus?.state === "local" || props.controller.options.providerStatus?.state === "fallback");
const generating = computed(() => props.snapshot.pending && props.snapshot.messages.at(-1)?.pending === true);
const queueAvailable = computed(() => !disconnected.value && (generating.value || props.snapshot.queued.length > 0));
const hasContent = computed(() => props.snapshot.draft.trim() !== "" || files.attachments.value.length > 0);
const queueCaptureFailed = ref(false);
const hint = computed(() => composerHint(props.controller.options, props.snapshot, { phone: props.phone, generating: generating.value, steer: canSteer.value, disconnected: disconnected.value, queue: queueAvailable.value }, props.locale));
const placeholder = computed(() => composerPlaceholder(props.controller.options, props.prominent, props.locale));
const rows = computed(() => props.prominent ? 3 : props.controller.options.composerRows ?? (props.controller.options.composerPlaceholder ? 2 : 1));

/** @param tokens - Commands and explicit file mentions after the edit. */
function updateTokens(tokens: readonly QuireKitChatInputToken[]): void {
  if (canAttach.value) attachMentions(props.snapshot, files, slashTokens.value, tokens);
  slashTokens.value = tokens;
}
/** @param query - Text after a trigger. @param signal - Cancels a superseded lookup. @returns Matching commands or files. */
function slashCandidates(query: QuireKitChatInputQuery, signal: AbortSignal): readonly QuireKitChatInputCandidate[] {
  if (signal.aborted) return [];
  const needle = query.search.toLocaleLowerCase();
  if (query.kind === "mention") {
    const files = canAttach.value ? fileCandidates(props.snapshot, needle, zh.value) : [];
    const targets = props.controller.options.references?.find(needle, zh.value) ?? [];
    return [...files.slice(0, 4), ...targets.map(({ key, label, description }) => ({
      key: "doc:" + key, label, ...(description ? { description } : {})
    })), ...files.slice(4)];
  }
  return (props.controller.options.slashCommands?.() ?? [])
    .filter(command => !needle || command.label.toLocaleLowerCase().includes(needle) || command.description?.toLocaleLowerCase().includes(needle))
    .slice(0, 30).map(command => ({ key: command.id, label: command.label, ...(command.description ? { description: command.description } : {}) }));
}
/** @returns What the model reads instead of the draft, and the draft's files. */
function submission() {
  const modelPrompt = expandSlashCommands(props.snapshot.draft, slashTokens.value, props.controller.options.slashCommands?.() ?? []);
  const references = chosenReferences(props.snapshot.draft, slashTokens.value);
  return { ...(references.length ? { references } : {}), ...(modelPrompt === undefined ? {} : { modelPrompt }), ...(files.attachments.value.length ? { attachments: files.attachments.value } : {}) };
}
/** Sends the draft with its files; they leave the composer once the request is accepted. */
function send(): void {
  if (files.blocked.value) return;
  const draft = props.snapshot.draft;
  const command = canCompact && !files.attachments.value.length && !slashTokens.value.length
    ? /^\/compact(?:\s+([\s\S]*))?$/u.exec(draft.trim()) : null;
  if (command) {
    void compact(command[1]?.trim(), draft);
    return;
  }
  const pending = props.controller.submit(submission());
  if (props.controller.getSnapshot().pending) files.clear();
  void pending;
}
/** Accept the current draft for the next available turn. */
function enqueue(): void {
  if (files.blocked.value) return;
  const accepted = props.controller.enqueue(submission());
  queueCaptureFailed.value = !accepted;
  if (accepted) files.clear();
  void focus();
}
/** Adds the draft to the answer being written, or queues it when the request cannot take it or files come with it. */
async function steer(): Promise<void> {
  if (files.attachments.value.length || submission().references?.length || !(await props.controller.steer())) enqueue();
  else void focus();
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
  if (await props.controller.compactConversation(focus)) {
    if (draft && props.controller.getSnapshot().draft === draft) props.controller.setDraft("");
    return;
  }
  if (props.controller.getSnapshot().errorCode) return;
  compactNotice.value = zh.value ? "对话还不长，暂时没有可压缩的内容" : "The conversation is still short; there is nothing to compact yet";
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { compactNotice.value = undefined; }, 4000);
}
onBeforeUnmount(() => clearTimeout(noticeTimer));
/** @param event - Escape after the rich input had a chance to close its own candidate list. */
function cancelFromDraft(event: KeyboardEvent): void {
  if (!generating.value || event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.repeat) return;
  event.preventDefault();
  event.stopPropagation();
  props.controller.stop();
}
/** Restore keyboard focus to the input. */
async function focus(): Promise<void> { await nextTick(); (richInput.value ?? composer.value)?.focus({ preventScroll: true }); }
/** @param text - Instruction to append to the editable draft. @param attachments - Files of a failed or stopped turn. @param references - Native mentions. */
async function addToDraft(text: string, attachments?: readonly AiChatAttachment[], references?: readonly AiChatReference[]): Promise<void> {
  if (attachments && !files.restore(attachments)) return;
  const draft = props.snapshot.draft;
  if (text && draft !== text && !draft.endsWith(`\n\n${text}`)) {
    const combined = draft ? `${draft}\n\n${text}` : text;
    props.controller.setDraft(combined);
    if (references?.length) slashTokens.value = [...slashTokens.value, ...recoveredReferences(text, combined.length - text.length, references)];
  }
  await focus();
}
/** @param task - Start page task; its skill becomes the draft's first command, as if picked after `/`. */
async function placeTask(task: Pick<AiChatStartTask, "prompt" | "skill">): Promise<void> {
  const command = task.skill === undefined ? undefined : props.controller.options.slashCommands?.().find(item => item.id === task.skill);
  if (command === undefined) return addToDraft(task.prompt);
  const token = `/${command.label}`;
  props.controller.setDraft(`${token} ${task.prompt}`);
  slashTokens.value = [{ id: `start-${command.id}`, key: command.id, kind: "command", from: 0, to: token.length, text: token }];
  await focus();
}
defineExpose({ focus, addToDraft, placeTask, compact, openModelMenu: () => modelMenu.value?.open() });
</script>

<template>
  <div class="qk-ai-chat__composer-region" :data-prominent="prominent || undefined" :data-queue-paused="!snapshot.pending && snapshot.queued.length > 0 || undefined">
    <slot />
    <LiveSelection v-if="controller.selectionReference" :source="controller.selectionReference" :locale="locale" @removed="focus" />
    <QuireChatComposer ref="composer" inline-actions-on-narrow :model-value="snapshot.draft" :label="zh ? '对话输入' : 'AI prompt'" variant="elevated" density="compact" :rows="rows"
      :placeholder="placeholder" :busy="generating" :has-content="files.attachments.value.length > 0"
      :submit-disabled="disconnected || snapshot.pending || snapshot.queued.length > 0 || files.blocked.value"
      v-bind="canAttach ? { addTransferFiles } : {}"
      @update:model-value="queueCaptureFailed = false; controller.setDraft($event)" @submit="send" @stop="controller.stop()">
      <template v-if="controller.options.slashCommands || canAttach || controller.options.references" #input="{ value, label, disabled, readOnly, submitMode, updateValue, submit }">
        <QuireChatRichInput ref="richInput" @keydown.esc.exact="cancelFromDraft" :model-value="value" :tokens="slashTokens" :label="label" :submit-mode="submitMode" :rows="rows"
          :placeholder="placeholder"
          :disabled="disabled" :read-only="readOnly" :resolve-candidates="slashCandidates"
          @update:model-value="updateValue" @update:tokens="updateTokens" @submit="submit()" />
      </template>
      <template v-if="snapshot.queued.length || files.items.value.length" #header>
        <QuireAttachments v-if="files.items.value.length" :items="files.items.value" layout="strip" :label="zh ? '草稿附件' : 'Draft attachments'" @action="onAttachment" />
        <RequestQueue v-if="snapshot.queued.length" :requests="snapshot.queued" :paused="!snapshot.pending" :locale="locale"
          @edit="withdraw($event, true)" @remove="withdraw($event, false)" @resume="controller.resumeQueue(); focus()" />
      </template>
      <template #tools>
        <QuireIconButton v-if="canAttach" :label="zh ? '添加图片与文件' : 'Add images and files'" :title="zh ? '添加图片与文件' : 'Add images and files'" size="xs" variant="ghost"
          data-ai-attach @click="picker?.click()"><QuireIcon name="paperclip" :size="16" /></QuireIconButton>
        <QuireTypography v-if="controller.options.fixedAuthorizationMode" as="span" variant="helper">
          {{ controller.options.authorizationPresentation?.[snapshot.authorizationMode]?.label
            ?? (snapshot.authorizationMode === 'request-approval' ? (zh ? '请求批准' : 'Request approval') : (zh ? '完全访问' : 'Full access')) }}
        </QuireTypography>
        <AuthorizationSelect v-else-if="controller.options.authorizationModeSelection !== false" :locale="locale" :model-value="snapshot.authorizationMode" :disabled="snapshot.pending" :presentation="controller.options.authorizationPresentation" @update:model-value="controller.selectAuthorizationMode" />
      </template>
      <template #actions>
        <template v-if="queueAvailable && generating && hasContent">
          <QuireButton v-if="canSteer" size="xs" variant="soft" color="primary" :title="zh ? '插进正在进行的这一轮，模型下一步前会读到' : 'Add to the running request; the model reads it before its next step'" @click="steer">{{ zh ? '插话' : 'Steer' }}</QuireButton>
          <QuireButton size="xs" :variant="canSteer ? 'ghost' : 'soft'" @click="enqueue">{{ zh ? '排队发送' : 'Queue message' }}</QuireButton>
        </template>
        <ModelSelect v-else-if="!disconnected" ref="modelMenu" :models="snapshot.models" :model-value="snapshot.selectedModelId" :pinned="snapshot.pinnedModelIds"
          :thinking-level="snapshot.thinkingLevel" :locale="locale" :disabled="snapshot.pending" @update:model-value="controller.selectModel"
          @pin="(id, pinned) => controller.pinModel(id, pinned)" @thinking="controller.selectThinkingLevel" />
        <QuireButton v-else-if="controller.options.providerSettings" size="xs" variant="ghost"
          :aria-label="zh ? '连接 AI 模型' : 'Connect an AI model'" @click="emit('settings')"><template #leading><QuireIcon name="link" :size="16" /></template>{{ zh ? '连接 AI 模型' : phone ? 'Connect' : 'Connect an AI model' }}</QuireButton>
      </template>
      <template v-if="queueAvailable && !generating" #submit>
        <QuireButton size="xs" variant="soft" :disabled="!hasContent" @click="enqueue">{{ zh ? '排队发送' : 'Queue message' }}</QuireButton>
      </template>
      <template #footer>
        <QuireTypography v-if="queueCaptureFailed && queueAvailable" as="span" variant="helper" role="alert">{{ zh ? '无法记录当前文档位置。请重新选择后排队发送。' : 'Unable to capture the document target. Select it again and retry.' }}</QuireTypography>
        <QuireButton v-else-if="files.reading.value" size="xs" variant="text" @click="files.cancel()">{{ files.notice.value }} · {{ zh ? '取消' : 'Cancel' }}</QuireButton>
        <QuireTypography v-else-if="files.notice.value" as="span" variant="helper" role="alert" class="qk-ai-chat__attachment-notice" data-ai-attachment-notice>{{ files.notice.value }}</QuireTypography>
        <QuireTypography v-else as="span" variant="helper" class="qk-ai-chat__connection-status qk-ai-chat__secondary" :data-ai-provider-status="controller.options.providerStatus?.state">{{ hint }}</QuireTypography>
      </template>
    </QuireChatComposer>
    <input v-if="canAttach" ref="picker" type="file" multiple hidden :aria-label="zh ? '选择图片与文件' : 'Choose images and files'"
      :accept="pickerAccept(policy(controller.options.attachments))" @change="onPicked" />
    <ConversationStatus :thinking-level="snapshot.thinkingLevel" :context="snapshot.context" :locale="locale"
      :compactable="canCompact && !snapshot.pending && snapshot.messages.length > 0" :notice="compactNotice" @compact="compact" />
  </div>
</template>
