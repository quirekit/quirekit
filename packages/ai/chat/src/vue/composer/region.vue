<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { QuireAttachments, QuireButton, QuireChatComposer, QuireChatRichInput, QuireIcon, QuireIconButton, QuireTypography } from "@quirekit/ui/vue";
import type { QuireKitAttachmentActionDetails, QuireKitChatComposerInstance, QuireKitChatInputCandidate, QuireKitChatInputQuery, QuireKitChatInputToken } from "@quirekit/ui";
import type { AiChatController, AiChatSnapshot } from "../../types";
import type { AiChatStartTask } from "../../start/types";
import AuthorizationSelect from "../authorization-select.vue";
import ModelSelect from "../model-select.vue";
import ConversationStatus from "../conversations/status.vue";
import RequestQueue from "./queue.vue";
import LiveSelection from "./live-selection.vue";
import { expandSlashCommands } from "./slash";
import { useDraftAttachments } from "./attachments";
import { composerHint } from "./hint";

const props = defineProps<{
  /** Product-owned controller. */
  readonly controller: AiChatController;
  /** Current controller snapshot. */
  readonly snapshot: AiChatSnapshot;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
  /** Taller input for the centred composer of the start page. */
  readonly prominent?: boolean | undefined;
}>();
const zh = computed(() => props.locale === "zh-CN");
const composer = ref<QuireKitChatComposerInstance>();
const modelMenu = ref<{ open(): void }>();
const picker = ref<HTMLInputElement>();
const canSteer = computed(() => props.controller.options.responder.steer !== undefined);
const canAttach = props.controller.options.attachments !== false;
const canCompact = props.controller.options.responder.compact !== undefined;
const selectedModel = computed(() => props.snapshot.models.find(model => model.id === props.snapshot.selectedModelId));
const files = useDraftAttachments(() => selectedModel.value, () => props.locale);
// Picked slash commands stay tokens in the draft; the model reads each one's prompt in its place.
const slashTokens = ref<readonly QuireKitChatInputToken[]>([]);
watch(() => props.snapshot.draft, draft => { if (draft === "") slashTokens.value = []; });
const disconnected = computed(() => props.controller.options.providerStatus?.state === "local" || props.controller.options.providerStatus?.state === "fallback");
const generating = computed(() => props.snapshot.pending && props.snapshot.messages.at(-1)?.pending === true);
const queueAvailable = computed(() => !disconnected.value && (generating.value || props.snapshot.queued.length > 0));
const hasContent = computed(() => props.snapshot.draft.trim() !== "" || files.attachments.value.length > 0);
const queueCaptureFailed = ref(false);
const hint = computed(() => composerHint(props.controller.options, props.snapshot, { generating: generating.value, steer: canSteer.value, disconnected: disconnected.value, queue: queueAvailable.value }, props.locale));
const placeholder = computed(() => props.controller.options.composerPlaceholder
  ?? (props.prominent ? (zh.value ? "描述你想做的内容，可添加图片与文件" : "Describe what you want to make; add images and files if useful")
    : zh.value ? "想写点什么，或修改哪里？" : "What would you like to write or change?"));

/** @param query - Text after `/`. @param signal - Cancels a superseded lookup. @returns Matching commands. */
function slashCandidates(query: QuireKitChatInputQuery, signal: AbortSignal): readonly QuireKitChatInputCandidate[] {
  if (signal.aborted || query.kind !== "command") return [];
  const needle = query.search.toLocaleLowerCase();
  return (props.controller.options.slashCommands?.() ?? [])
    .filter(command => !needle || command.label.toLocaleLowerCase().includes(needle) || command.description?.toLocaleLowerCase().includes(needle))
    .slice(0, 30).map(command => ({ key: command.id, label: command.label, ...(command.description ? { description: command.description } : {}) }));
}
/** @returns What the model reads instead of the draft, and the draft's files. */
function submission() {
  const modelPrompt = expandSlashCommands(props.snapshot.draft, slashTokens.value, props.controller.options.slashCommands?.() ?? []);
  return { ...(modelPrompt === undefined ? {} : { modelPrompt }), ...(files.attachments.value.length ? { attachments: files.attachments.value } : {}) };
}
/** Sends the draft with its files; they leave the composer once the request is accepted. */
function send(): void {
  if (files.blocked.value) return;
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
  if (files.attachments.value.length || !(await props.controller.steer())) enqueue();
  else void focus();
}
/** @param id - Unsent request. @param edit - Whether to return its text to the draft. */
function withdraw(id: string, edit: boolean): void {
  const prompt = props.controller.withdrawQueued(id);
  if (edit && prompt !== undefined) void addToDraft(prompt);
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
  if (details.action === "remove") { files.remove(details.attachmentId); void focus(); }
}
const compactNotice = ref<string>();
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
/** Compacts the conversation; when there is nothing to compact yet, the status line says so for a moment. */
async function compact(): Promise<void> {
  if (await props.controller.compactConversation()) return;
  compactNotice.value = zh.value ? "对话还不长，暂时没有可压缩的内容" : "The conversation is still short; there is nothing to compact yet";
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { compactNotice.value = undefined; }, 4000);
}
onBeforeUnmount(() => clearTimeout(noticeTimer));
/** Restore keyboard focus to the input. */
async function focus(): Promise<void> { await nextTick(); composer.value?.focus({ preventScroll: true }); }
/** @param text - Instruction to append to the editable draft. */
async function addToDraft(text: string): Promise<void> {
  const draft = props.snapshot.draft;
  if (draft !== text && !draft.endsWith(`\n\n${text}`)) props.controller.setDraft(draft ? `${draft}\n\n${text}` : text);
  await focus();
}
/** @param task - Start page task; its skill becomes the draft's first command, as if picked after `/`. */
async function placeTask(task: Pick<AiChatStartTask, "prompt" | "skill">): Promise<void> {
  const command = task.skill === undefined ? undefined : props.controller.options.slashCommands?.().find(item => item.id === task.skill);
  if (command === undefined) { props.controller.setDraft(task.prompt); await focus(); return; }
  const token = `/${command.label}`;
  props.controller.setDraft(`${token} ${task.prompt}`);
  slashTokens.value = [{ id: `start-${command.id}`, key: command.id, kind: "command", from: 0, to: token.length, text: token }];
  await focus();
}
defineExpose({ focus, addToDraft, placeTask, compact, openModelMenu: () => modelMenu.value?.open() });
</script>

<template>
  <div class="qk-ai-chat__composer-region" :data-prominent="prominent || undefined" :data-queue-paused="!snapshot.pending && snapshot.queued.length > 0 || undefined">
    <LiveSelection v-if="controller.selectionReference" :source="controller.selectionReference" :locale="locale" @removed="focus" />
    <QuireChatComposer ref="composer" :model-value="snapshot.draft" :label="zh ? '对话输入' : 'AI prompt'" variant="elevated" density="compact" :rows="prominent ? 3 : 1"
      :placeholder="placeholder" :busy="generating" :has-content="files.attachments.value.length > 0"
      :submit-disabled="disconnected || snapshot.pending || snapshot.queued.length > 0 || files.blocked.value"
      v-bind="canAttach ? { addTransferFiles } : {}"
      @update:model-value="queueCaptureFailed = false; controller.setDraft($event)" @submit="send" @stop="controller.stop()">
      <template v-if="controller.options.slashCommands" #input="{ value, label, disabled, readOnly, submitMode, updateValue, submit }">
        <QuireChatRichInput :model-value="value" :tokens="slashTokens" :label="label" :submit-mode="submitMode" :rows="prominent ? 3 : 1"
          :placeholder="zh ? `${placeholder}${placeholder.endsWith('？') ? '' : '，'}输入 / 使用技能` : `${placeholder}${placeholder.endsWith('?') ? '' : '.'} Type / for skills`"
          :disabled="disabled" :read-only="readOnly" :resolve-candidates="slashCandidates"
          @update:model-value="updateValue" @update:tokens="slashTokens = $event" @submit="submit()" />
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
        <QuireButton v-else-if="controller.options.providerSettings" size="xs" variant="ghost" @click="controller.options.providerSettings.open()"><template #leading><QuireIcon name="link" :size="16" /></template>{{ zh ? '连接 AI 模型' : 'Connect an AI model' }}</QuireButton>
      </template>
      <template v-if="queueAvailable && !generating" #submit>
        <QuireButton size="xs" variant="soft" :disabled="!hasContent" @click="enqueue">{{ zh ? '排队发送' : 'Queue message' }}</QuireButton>
      </template>
      <template #footer>
        <QuireTypography v-if="queueCaptureFailed && queueAvailable" as="span" variant="helper" role="alert">{{ zh ? '无法记录当前文档位置。请重新选择后排队发送。' : 'Unable to capture the document target. Select it again and retry.' }}</QuireTypography>
        <QuireTypography v-else-if="files.notice.value" as="span" variant="helper" role="alert" class="qk-ai-chat__attachment-notice" data-ai-attachment-notice>{{ files.notice.value }}</QuireTypography>
        <QuireTypography v-else as="span" variant="helper" class="qk-ai-chat__connection-status qk-ai-chat__secondary" :data-ai-provider-status="controller.options.providerStatus?.state">{{ hint }}</QuireTypography>
      </template>
    </QuireChatComposer>
    <input v-if="canAttach" ref="picker" type="file" multiple hidden :aria-label="zh ? '选择图片与文件' : 'Choose images and files'"
      accept="image/png,image/jpeg,image/gif,image/webp,text/*,.md,.markdown,.csv,.tsv,.json,.xml,.html,.yaml,.yml,.log,.js,.ts,.py" @change="onPicked" />
    <ConversationStatus :thinking-level="snapshot.thinkingLevel" :context="snapshot.context" :locale="locale"
      :compactable="canCompact && !snapshot.pending && snapshot.messages.length > 0" :notice="compactNotice" @compact="compact" />
  </div>
</template>
