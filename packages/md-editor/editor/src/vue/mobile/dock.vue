<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch, type Ref } from "vue";
import { QuireFileIcon, QuireIcon, QuireToolbar, QuireTaskPanel, QuireActionDirectory, QuireThemeProvider, QuirePopoverRoot, QuirePopoverAnchor, QuirePopoverContent } from "@quirekit/ui/vue";
import type { QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import type { MsfeEditor, MsfeTarget } from "@quirekit/msfe-core";
import type { EditorState } from "@quirekit/cm-state";
import type { MdEditorLocale } from "../types";
import type { MdMentionSource } from "../../commands/types";
import type { MdDialogKind } from "../dialogs/types";
import type { MdFileMode } from "../files/types";
import type { MdExporter } from "../../export/types";
import { mdEditorMessages } from "../messages";
import { isMdDockPanel, createMdMobileTools, mobileDockItems, mobileFormatRows, mobileListItems, mobileListPoint, mobileFileDirectory } from "../../workspace/mobile";
import { toolbarItems } from "../toolbar/configuration";
import { runToolbarAction } from "../toolbar/actions";
import { dispatchChromeIntent } from "../toolbar/intent";
import { useMobileViewport } from "./viewport";
import { useMdOverlayTarget } from "../overlays/context";
import { useMobileTaskContext } from "./context";
import { mobileFloatingTheme } from "./controls";
import Insertion from "./insertion.vue";
import type { MdBlockInsertionRequest } from "../blocks/insertion/types";
import "./styles.css";
const props = defineProps<{
  /** Canonical source owner. */ editor: MsfeEditor;
  /** Accepted current state. */ state: EditorState;
  /** Shared product language. */ locale: MdEditorLocale;
  /** Document layout explicitly admits fixed bottom chrome. */ fixed: boolean;
  /** Responsive consumer visibility. */ visible: boolean;
  /** Explicit product root, including embedded instances. */ root: HTMLElement | null;
  /** Host-installed Word capability. */ docx?: boolean;
  /** Host-installed format exporters. */ exporters?: readonly MdExporter[];
  /** Installed library label. */ templateName?: string | undefined;
  /** Optional contacts. */ mentions?: MdMentionSource | undefined;
}>();
const emit = defineEmits<{
  /** Existing shared source editor. */ edit: [kind: MdDialogKind, target?: MsfeTarget, body?: string];
  /** Deferred insertion beside the original table or code block. */ insert: [request: MdBlockInsertionRequest];
  /** Existing file protocol. */ file: [mode: MdFileMode, exporter?: string];
  /** Installed template workspace. */ template: [];
  /** Show the comment list. */ comments: [];
}>();
const text = computed(() => mdEditorMessages[props.locale]), bar = shallowRef<HTMLElement | null>(null), root = computed(() => props.root), portal = useMdOverlayTarget();
const style = useMobileViewport(root as Ref<HTMLElement | null>, bar, computed(() => props.visible && props.fixed));
const panel = ref(""), list = ref(false), insertion = ref(false), initial = ref(""), button = shallowRef<HTMLElement | null>(null);
const revision = shallowRef(0), listPoint = shallowRef({ left: "0px", top: "0px" });
const handoff = ref(false);
const feedback = ref("");
watch(() => props.state, () => { feedback.value = ""; });
const insertionSurface = shallowRef<HTMLElement | null>(null), panelSurface = shallowRef<HTMLElement | null>(null);
const overflowOpen = ref(false), overflowSurface = shallowRef<HTMLElement | null>(null);
const taskSurface = computed(() => insertion.value ? insertionSurface.value : panel.value ? panelSurface.value : overflowSurface.value);
useMobileTaskContext(computed(() => props.editor), computed(() => props.state), taskSurface, root, computed(() => props.fixed));
const tools = computed(() => createMdMobileTools(props.editor));
watch(tools, (_next, previous) => { previous.close(); close(); });
/** @returns The raw owner-local chrome element without proxying its DOM identity. */
function getElement(): HTMLElement | null { return bar.value; }
/** @returns Only the current task's physical obstruction; exiting siblings cannot retarget it. */
function getTaskElement(): HTMLElement | null { return taskSurface.value; }
defineExpose({ getElement, getTaskElement, active: computed(() => !!panel.value || list.value || insertion.value || overflowOpen.value) });
watch([() => props.editor, () => props.visible], ([editor, visible], _old, cleanup) => { if (visible) cleanup(editor.history.subscribe(() => revision.value++)); }, { immediate: true });
const entries = computed(() => { void props.state; void revision.value; if (!props.visible && !panel.value && !list.value) return []; return toolbarItems(props.editor, props.locale, props.docx !== false, props.templateName, props.exporters); });
const rows = computed(() => mobileFormatRows(entries.value, props.locale));
const lists = computed(() => mobileListItems(entries.value));
const selectionTools = computed(() => { void props.state; return panel.value ? tools.value.selection(props.locale) : []; });
const filePath = ref("");
const directory = computed(() => mobileFileDirectory(panel.value === "files" ? entries.value : [], filePath.value));
watch(panel, () => { filePath.value = ""; });
/** @param value Branch or leaf in the current file directory. */
function chooseFile(value: string): void {
  const row = directory.value.actions.find(item => item.value === value);
  if (!row || row.disabled) return;
  if (row.kind !== "branch") { select(value); return; }
  filePath.value = value;
  void nextTick(() => panelSurface.value?.querySelector<HTMLButtonElement>("button[data-action-value]:enabled")?.focus());
}
/** Return to the originating group without releasing the document anchor. */
function backToFiles(): void {
  const value = filePath.value;
  filePath.value = "";
  void nextTick(() => panelSurface.value?.querySelector<HTMLButtonElement>(`[data-action-value="${value}"]`)?.focus());
}
const dock = computed(() => props.visible ? mobileDockItems(props.editor, entries.value, props.locale) : []);
onBeforeUnmount(() => tools.value.close());
watch(() => props.state, () => { if (!tools.value.allowed(panel.value === "format" || list.value || insertion.value)) close(); });
/** Ends the one chrome task and its retained source intent. */
function close(): void { panel.value = ""; list.value = false; insertion.value = false; tools.value.close(); }
/** @param open - Effective overflow session. @param trigger - Stable row entry, captured before modal focus. */
function overflowChanged(open: boolean, trigger: HTMLElement | null): void {
  overflowOpen.value = open;
  if (open) { close(); button.value = trigger; handoff.value = false; tools.value.begin(); }
  else if (!panel.value && !insertion.value && !list.value) { tools.value.close(); }
}
/** @param element - Actual physical obstruction; input resumes after the old modal has exited. */
function overflowMounted(element: HTMLElement | null): void {
  overflowSurface.value = element;
  if (!element && handoff.value && !panel.value && !insertion.value && !list.value && tools.value.owns()) props.editor.focus();
}
/** @param event - Bottom entry retains focus through the public toolbar. */
function open(event: QuireKitToolbarExecuteEvent): void {
  if (event.value === "undo" || event.value === "redo") { close(); runToolbarAction(props.editor, event.value, props.locale); return; }
  if (event.value === "comments") { close(); emit("comments"); return; }
  if (!isMdDockPanel(event.value)) {
    const captured = overflowOpen.value ? tools.value.target() : props.editor.captureTarget();
    if (!captured) return;
    handoff.value = true; action(event.value, captured); close(); return;
  }
  const element = event.nativeEvent?.target as HTMLElement | null;
  if (!overflowOpen.value) button.value = element?.closest("button") ?? bar.value;
  if (overflowOpen.value) { panel.value = ""; list.value = false; insertion.value = false; }
  else { close(); tools.value.begin(); }
  handoff.value = overflowOpen.value;
  if (event.value === "insert" || event.value === "image") { initial.value = event.value === "image" ? "image" : ""; insertion.value = true; }
  else if (event.value === "list") {
    listPoint.value = mobileListPoint(button.value); list.value = true;
  }
  else panel.value = event.value;
}
/** @param value - Original command identity. @param captured - Latest validated original source target. */
function action(value: string, captured: MsfeTarget): void {
  dispatchChromeIntent(props.editor, value, props.locale, captured, { edit: (...args) => emit("edit", ...args), file: (...args) => emit("file", ...args), template: () => emit("template") });
}
/** @param event - Continuous format operation or instantaneous list change. */
function format(event: QuireKitToolbarExecuteEvent): void {
  feedback.value = tools.value.format(event.value, props.locale);
  if (list.value) { close(); props.editor.focus(); }
}
/** @param value - Active directory action; navigation performs no document mutation. */
function select(value: string): void {
  const captured = tools.value.target(); if (!captured) return;
  if (value === "select-all" || value === "select-block") {
    tools.value.select(value);
    return;
  }
  handoff.value = true; action(value, captured); close();
}
/** @returns Accepted formatting restores input; untouched browsing returns to its entry. */
function finalFocus(): HTMLElement | null {
  return tools.value.finalFocus(button.value);
}
</script>
<template>
  <div v-show="visible" ref="bar" class="md-mobile-dock" :data-fixed="fixed" :style="fixed ? style : undefined" data-md-mobile-dock data-qk-not-prose>
    <QuireToolbar :label="text.toolbar" :items="dock" mode="mobile" align="center" variant="plain" preserve-focus :overflow-portal-target="portal ?? 'body'" :overflow-restore-focus="!handoff" @execute="open" @overflow-open-change="overflowChanged" @overflow-content-element-change="overflowMounted" />
  </div>
  <Insertion :editor="editor" :state="state" :locale="locale" :open="insertion" :mentions="mentions" :initial="initial" :anchor-el="() => button" @surface="insertionSurface = $event" @update:open="!$event && close()" @action="action" @insert="emit('insert', $event)" />
  <QuireTaskPanel :open="!!panel" :title="panel === 'format' ? text.format : directory.group?.label ?? text.importExport" :can-go-back="!!directory.group" @back="backToFiles" presentation="bottom" :anchor-el="() => button" :portal-target="portal ?? 'body'" :restore-focus="!handoff" :final-focus-el="finalFocus" @content-element-change="panelSurface = $event" @update:open="!$event && close()">
    <template v-if="panel === 'format'">
      <QuireToolbar :label="text.selection" :items="selectionTools" mode="mobile" variant="plain" overflow="visible" preserve-focus @execute="select($event.value)" />
      <QuireToolbar v-for="row in rows" :key="row.label" :label="row.label" :items="row.items" mode="mobile" variant="plain" align="center" overflow="visible" preserve-focus @execute="format" />
      <p v-if="feedback" role="status" class="m-0 p-qk-inline qk-type-helper text-qk-text-secondary">{{ feedback }}</p>
    </template>
    <QuireActionDirectory v-else :actions="directory.actions" @activate="chooseFile">
      <template #icon="{ action }">
        <QuireFileIcon v-if="directory.icons.has(action.value)" :kind="directory.icons.get(action.value)" :size="16" />
        <QuireIcon v-else-if="action.icon" :name="action.icon" />
      </template>
    </QuireActionDirectory>
  </QuireTaskPanel>
  <QuireThemeProvider :surface="false" :overrides="mobileFloatingTheme">
    <QuirePopoverRoot :open="list" placement="top" :restore-focus="false" @update:open="!$event && close()">
      <QuirePopoverAnchor><span class="md-mobile-list-anchor" :style="listPoint" /></QuirePopoverAnchor>
      <QuirePopoverContent v-if="list" :portal-target="portal ?? 'body'" :show-arrow="false" width="auto" padding="none" class="md-mobile-toolbar-panel"><QuireToolbar :label="text.blocks" :items="lists" mode="mobile" variant="elevated" overflow="visible" preserve-focus @execute="format" /></QuirePopoverContent>
    </QuirePopoverRoot>
  </QuireThemeProvider>
</template>
