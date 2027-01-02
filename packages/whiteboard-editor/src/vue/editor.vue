<script setup lang="ts">
import BookShelf from "./books.vue";
import { bookMessages } from "../books/messages";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { createTheme, quireIconRegistry, type QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import { QuireIconButton, QuireAlert, QuireButton, QuireIcon, QuireMenu, QuireIconProvider, QuireThemeProvider, QuireToolbar, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui/vue";
import { createWhiteboardWorkspace } from "../board/entry";
import type { WhiteboardContextMenu, WhiteboardEditor } from "../board/types";
import type { WhiteboardEditorEmits, WhiteboardEditorHandle, WhiteboardEditorProps, WhiteboardEditorSlots } from "./types";
import { bindWhiteboardControls, exportWhiteboardFile, whiteboardControls, insertWhiteboardTopics, whiteboardAccept, readWhiteboardFile } from "../ui/files";
import { guardWhiteboardLeave } from "../runtime/leave";
import { useWhiteboardDraft } from "./draft/use";
import { WhiteboardError } from "@quirekit/whiteboard";
import { useWhiteboardMessages } from "./messages";
import { prepareAssistant } from "./assistant-modules";
import Assistant from "./assistant.vue";
import BoardToolbar from "./toolbar.vue";
import { whiteboardHeader, observeWhiteboardHeader } from "../ui/header";
import BoardControls from "./controls.vue";
import type { WhiteboardControl } from "../board/types";
import PageActions from "./page-actions.vue";
import type { WhiteboardPageTask } from "../board/pages/types";
import BoardMenu from "./navigation/menu.vue";
import "./styles.css";

const props = withDefaults(defineProps<WhiteboardEditorProps>(), { header: true, hints: true }), emit = defineEmits<WhiteboardEditorEmits>();
defineSlots<WhiteboardEditorSlots>();
const filesOpen = ref(false);
watch([()=>props.library?.namespace,()=>props.library?.access,()=>props.document,readOnlySource], () => { filesOpen.value=false; });
/** @returns Whether the outer host has locked this board. */
function readOnlySource():boolean { return !!props.readOnly; }
/** Restore focus to the originating command after closing the file view. */
function dismissFiles():void{
  filesOpen.value=false;
  void nextTick(()=>shell.value?.querySelector<HTMLElement>("[data-book-launch]")?.focus());
}
const shell = ref<HTMLElement>(), compact = ref(false);
const heading = ref<HTMLElement>();
const showTitle = ref(false);
const { locale, text, failure } = useWhiteboardMessages();
const fallback = createTheme(), theme = computed(() => props.theme ?? fallback);
const container = ref<HTMLElement>(), input = ref<HTMLInputElement>(), runtime = shallowRef<WhiteboardEditor>();
const loading = ref(true), busy = ref(false), error = ref<unknown>(), dirty = ref(false);
const context = shallowRef<WhiteboardContextMenu>();
const outlets = shallowRef<Record<string, WhiteboardControl[]>>({});
const pageTask = shallowRef<WhiteboardPageTask>();
const assistant=ref(false), started=ref(false);
const attempt=ref(0);
/** @param open - The phone overlay restores this same canvas when it releases the background. */
function toggleAssistant(open: boolean): void {
  runtime.value?.focus();
  if (open) started.value = true;
  assistant.value = open;
}

const pdf=ref(false), book=ref(false), regions=ref(0);
const pendingImport = shallowRef<File>();
const draft = useWhiteboardDraft({ runtime, readOnly: () => !!props.readOnly, changed: markChanged });
const readOnly = computed(() => !!props.readOnly || draft.blocked.value);
const layout = computed(() => whiteboardHeader(outlets.value, compact.value, props.header !== false,
  readOnly.value, !!draft.state.value?.candidate));
/** Recreate the original view only after a successful, explicit discard of a resumed copy. */
async function discardDraft(): Promise<void> {
  if (await draft.discard()) await mount();
}
watch([runtime,readOnly,()=>props.ai],()=>{assistant.value=false;started.value=false;});
let releaseLeave: (() => void) | undefined;
let generation = 0, abort: AbortController | undefined;
// The two layouts share both action identity and the live permission checks.
const controls = computed(() => {
  const unavailable = !runtime.value ? text.value.notReady : busy.value ? text.value.processing : undefined;
  const files = whiteboardControls(text.value, unavailable, draft.blocked.value ? text.value.recoveryRequired
    : readOnly.value ? text.value.boardReadonly : undefined, book.value, regions.value, runtime.value?.fixedViewport,pdf.value);
  return bindWhiteboardControls(files,props.toolbarPlugins,!!unavailable || readOnly.value);
});
/** @param reason - Current action error. */
function report(reason: unknown): void { error.value = reason; emit("error", reason); }
/** Signals unsaved source independently of local checkpoint completion. */
function markChanged(): void { dirty.value = true; draft.change(); emit("change"); }
/** Loads one isolated scene, disposing stale asynchronous mounts. */
async function mount(): Promise<void> {
  context.value = undefined;
  pageTask.value = undefined;
  outlets.value = {};
  const ticket = ++generation; draft.stop(); abort?.abort(); runtime.value?.destroy(); runtime.value = undefined;
  const controller = new AbortController(); abort = controller;
  loading.value = true; busy.value = false; dirty.value = false; error.value = ""; pendingImport.value = undefined;
  try {
    await nextTick(); if (ticket !== generation || !container.value) return;
    await draft.start(props.document, props.drafts, container.value.ownerDocument);
    if (ticket !== generation) return;
    const source = draft.opening(props.document, !props.embedded && !props.transport);
    const editor = await createWhiteboardWorkspace({ container: container.value, document: source, theme: theme.value.scheme, locale: locale.value,
      bookPage:props.bookPage, extensions:props.extensions, embedOrigins: props.embedOrigins, transport:props.transport, fileSource: props.fileSource, readOnly: readOnly.value, signal: controller.signal,
      onContextMenu: menu => { if (ticket === generation) context.value = menu; },
      onControls: (group, controls) => {
        if (ticket !== generation) return;
        const next = { ...outlets.value };
        if (controls.length) next[group] = controls;
        else delete next[group];
        outlets.value = next;
      },
      onPageTask: task => { if (ticket === generation) pageTask.value = task; },
      onFileModeChange: (value,count,paper)=>{if(ticket===generation){pdf.value=paper;book.value=value;regions.value=count;}},
      /** Records source invalidation only for the live mount. */
      onChange() { if (ticket === generation && !draft.blocked.value) markChanged(); },
    });
    if (ticket !== generation) { editor.destroy(); return; }
    runtime.value = editor; draft.restoreView(); editor.setLocale(locale.value); editor.setTheme(theme.value.scheme); editor.setReadOnly(readOnly.value);
    editor.setEmbedOrigins?.(props.embedOrigins); editor.setFileSource(props.fileSource); editor.setFileRelations?.(props.fileRelations); emit("ready", editor);
  } catch (reason) { if (ticket === generation && !controller.signal.aborted) report(reason); }
  finally { if (ticket === generation) loading.value = false; }
}
/** @param action - Shared toolbar intent. @returns Completion of export or view operation. */
async function execute(action: Pick<QuireKitToolbarExecuteEvent, "value">): Promise<void> {
  const editor = runtime.value; if (!editor || busy.value) return;
  const command = layout.value.actions.get(action.value);
  if (command) { command(); return; }
  try { await controls.value.execute(editor,action.value,() => runFileAction(editor,action)); }
  catch (reason) { if (runtime.value === editor) report(reason); }
}
/** @param editor - Live board. @param action - Unclaimed built-in command. @returns File or viewport operation completion. */
async function runFileAction(editor: WhiteboardEditor, action: Pick<QuireKitToolbarExecuteEvent, "value">): Promise<void> {
  if (action.value === "import") { if (!readOnly.value) input.value?.click(); return; }
  if (action.value === "fit") { editor.fit(); return; }
  busy.value = true; error.value = "";
  try {
    const owner = container.value!.ownerDocument;
    if (action.value === "source" || action.value === "png" || action.value === "pdf") {
      await exportWhiteboardFile(owner, editor, props.document.title, action.value);
    }
  } catch (reason) { report(reason); } finally { busy.value = false; }
}
/** @param event - Explicitly selected local file. @returns Import completion, preserving source on failure. */
async function importFile(event: Event): Promise<void> {
  const field = event.target as HTMLInputElement, file = field.files?.[0]; field.value = "";
  if (!file || !runtime.value || readOnly.value || busy.value) return;
  const current = runtime.value;
  if (await insertWhiteboardTopics(current, file) || runtime.value !== current || readOnly.value) return;
  if (dirty.value || draft.state.value?.candidate) { pendingImport.value = file; return; }
  await loadFile(file);
}
/** @param file - Explicitly accepted replacement. @returns Import completion without discarding an invalid draft. */
async function loadFile(file: File): Promise<void> {
  const target = runtime.value, ticket = generation;
  if (!target || readOnly.value || busy.value) return;
  pendingImport.value = undefined;
  busy.value = true; error.value = "";
  try {
    const source = await readWhiteboardFile(file);
    if (ticket === generation && !readOnly.value) await target.importScene(source);
  } catch (reason) { if (ticket === generation) report(reason); }
  finally { if (ticket === generation) busy.value = false; }
}
/** @param scope - Requested source and preview scope. @returns A matched pair after recovery is resolved. */
async function capture(scope: "snapshot" | "snapshotPage" | "snapshotSelection") {
  if (!runtime.value) throw new WhiteboardError("notReady", "白板尚未加载完成");
  if (draft.blocked.value) throw new WhiteboardError("recoveryRequired", "请先恢复或丢弃本机草稿");
  return runtime.value[scope]();
}
const handle: WhiteboardEditorHandle = {
  snapshot: () => capture("snapshot"),
  snapshotPage: () => capture("snapshotPage"),
  snapshotSelection: () => capture("snapshotSelection"),
  /** @param accepted - Continuing host baseline. @returns Checkpoint cleanup after explicit host acceptance. */
  async clearDraft(accepted) {
    const ok = await draft.clear(accepted);
    if (ok) dirty.value = false;
    return ok;
  },
  /** Restores canvas input focus. */
  focus() { runtime.value?.focus(); },
};
defineExpose(handle);
let releaseHeader: (() => void) | undefined;
onMounted(() => {
  releaseHeader = observeWhiteboardHeader(shell.value!, value => { compact.value = value; });
  void mount();
});
watch([() => props.document, () => props.drafts], () => { void mount(); });
watch(readOnly, value => runtime.value?.setReadOnly(value), { flush: "sync" });
watch(draft.blocked, value => emit("draftPending", value), { flush: "sync" });
watch(() => props.fileSource, value => runtime.value?.setFileSource(value), { flush: "sync" });
watch(() => props.fileRelations, value => runtime.value?.setFileRelations?.(value));
watch(() => props.embedOrigins, value => runtime.value?.setEmbedOrigins?.(value), { flush: "sync" });
watch(locale, value => runtime.value?.setLocale(value));
watch(() => theme.value.scheme, value => runtime.value?.setTheme(value));
watch(dirty, value => {
  releaseLeave?.(); releaseLeave = undefined;
  const owner = container.value?.ownerDocument.defaultView;
  if (value && owner && !props.bookPage) releaseLeave = guardWhiteboardLeave(owner);
}, { flush: "sync" });
onBeforeUnmount(() => { generation++; releaseHeader?.(); draft.stop(); releaseLeave?.(); abort?.abort(); runtime.value?.destroy(); });
</script>

<template>
  <QuireThemeProvider :theme="theme"><QuireIconProvider :registry="quireIconRegistry">
    <section ref="shell" :inert="filesOpen" :aria-hidden="filesOpen || undefined" :data-compact="compact || undefined" class="qk-whiteboard-editor qk-scrollbars" :data-embedded="embedded || undefined" :lang="locale" :aria-label="text.workspace" :aria-busy="loading || busy">
      <header v-if="header !== false" class="qk-whiteboard-editor__header">
        <BoardMenu :files="compact ? controls.directory : []" :utilities="layout.entries"
          :state="draft.state.value" :disabled="!!props.readOnly || draft.working.value || !runtime" :error="draft.error.value"
          @select="execute({ value: $event })" @restore="draft.restore" @discard="discardDraft" @download="draft.download" />
        <div v-if="!embedded" class="qk-whiteboard-editor__identity">
          <QuireIcon name="whiteboard" :size="20" />
          <QuireTooltipRoot placement="bottom" :open="showTitle"
            @update:open="open => showTitle = !!(open && heading && heading.scrollWidth > heading.clientWidth)">
            <QuireTooltipTrigger as-child><h1 ref="heading">{{ title ?? document.title }}</h1></QuireTooltipTrigger>
            <QuireTooltipContent :content="title ?? document.title" />
          </QuireTooltipRoot>
        </div>
        <div class="qk-whiteboard-editor__toolbar"><QuireToolbar :label="text.files" :items="controls.toolbar" variant="plain" align="start" overflow="scroll" preserve-focus @execute="execute" /></div>
        <div v-if="layout.history" class="qk-whiteboard-editor__history"><BoardToolbar :toolbar="layout.history" /></div>
        <div v-if="!embedded || $slots.actions" class="qk-whiteboard-editor__actions">
          <span v-if="!draft.state.value?.candidate && !embedded && ($slots.status || readOnly || dirty)" class="qk-whiteboard-editor__status" role="status"><slot name="status">{{ readOnly ? text.readOnly : text.unsaved }}</slot></span>
          <QuireButton v-if="ai && !readOnly && runtime" variant="ghost" :aria-label="text.assistant" :aria-pressed="assistant" @pointerenter="prepareAssistant" @focus="prepareAssistant" @click="toggleAssistant(!assistant)"><template #leading><QuireIcon name="bot" /></template>AI</QuireButton>
          <QuireIconButton v-if="library && runtime && !readOnly && !library.access?.aborted" data-book-launch variant="ghost"
            :label="bookMessages(locale).title" :title="bookMessages(locale).title" @click="filesOpen=true"><QuireIcon name="folderOpen" /></QuireIconButton>
          <slot name="actions" />
        </div>
      </header>
      <input ref="input" type="file" :accept="whiteboardAccept(runtime)" hidden @change="importFile" />
      <BoardMenu v-if="header === false" :files="[]" :utilities="layout.entries"
          :state="draft.state.value" :disabled="!!props.readOnly || draft.working.value || !runtime" :error="draft.error.value"
          @select="execute({ value: $event })" @restore="draft.restore" @discard="discardDraft" @download="draft.download" />
      <div v-if="pendingImport" class="qk-whiteboard-editor__import-confirm" role="alert">
        <span>{{ text.importWarning }}</span>
        <QuireButton variant="ghost" @click="pendingImport = undefined">{{ text.keep }}</QuireButton>
        <QuireButton variant="outline" :disabled="readOnly || busy" @click="loadFile(pendingImport)">{{ text.replace }}</QuireButton>
      </div>
      <div class="qk-whiteboard-editor__workspace">
        <div ref="container" class="qk-whiteboard-editor__surface" />
        <BoardControls v-for="(items, group) in layout.portals" :key="group" :controls="items" />
        <PageActions v-if="pageTask" :key="pageTask.kind" :task="pageTask" />
        <QuireMenu v-if="context" :key="context.id" :open="true" :anchor-point="context.point" :items="context.items"
          :aria-label="context.label" :placement="context.placement" :width="context.width" initial-focus="menu"
          @select="context.select" @update:open="open => { if (!open) context?.close(); }" />
        <Assistant :key="attempt" @retry="attempt++" v-if="started && ai && runtime && !readOnly" :open="assistant" @finish="started=false;toggleAssistant(false)" :runtime="runtime" :theme="theme" @close="toggleAssistant(false)"/>
        <div v-if="loading || draft.working.value" class="qk-whiteboard-editor__loading" role="status">{{ draft.working.value ? text.processingDraft : text.loading }}</div>
        <QuireAlert v-if="error" class="qk-whiteboard-editor__error" color="danger" role="alert" closable
          :description="failure(error)" @close="error=undefined" />
      </div>
      <footer v-if="header" class="qk-whiteboard-editor__footer">
        <span v-if="draft.message.value" class="qk-whiteboard-editor__backup" :data-failed="draft.state.value?.status === 'unavailable' || undefined" role="status">{{ draft.message.value }}</span>
        <span v-else-if="embedded && book" class="qk-whiteboard-editor__scope">{{ text.embedHint }}</span>
        <template v-else-if="hints">
          <span class="qk-whiteboard-editor__hint">{{ text.hint }}</span>
          <span class="qk-whiteboard-editor__touch">{{ text.touchHint }}</span>
        </template>
        <QuireToolbar :label="text.view" :items="controls.viewport" preserve-focus @execute="execute" />
      </footer>
    </section>
    <BookShelf v-if="filesOpen && library && runtime" :options="library" :source="runtime" :title="document.title" :locale="locale" @dismiss="dismissFiles"
      v-slot="{ page, ready, change }">
      <Editor :key="page.key" :theme="theme" :document="page.document" :header="false" :book-page="page.info" :extensions="page.extensions"
        :file-source="fileSource" :file-relations="fileRelations" :embed-origins="embedOrigins" @ready="ready" @change="change" />
    </BookShelf>
  </QuireIconProvider></QuireThemeProvider>
</template>
