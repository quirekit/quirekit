<script setup lang="ts">
import "katex/dist/katex.min.css";
import "@quirekit/whiteboard-editor/styles.css";
import { computed, provide, shallowRef, useSlots, watch } from "vue";
import type { ExportTemplateReference } from '@quirekit/export-template';
import { useExportTemplateSelection } from './templates/selection';
import { useMsfeEditor, VueComponentViewRenderer, VueNodeViewHost } from "@quirekit/msfe-vue";
import SearchPanel from "./search/panel.vue";
import { QuireAlert, QuireIcon, QuireIconButton, QuireLocaleProvider, QuireProseSource, useQuireKitTheme } from "@quirekit/ui/vue";
import { createUiThemeOverrideStyle } from "@quirekit/ui";
import { bindMdDialogTheme } from "./dialog-theme";
import type { MsfeChangeEvent, MsfeTarget, SearchPanelProps } from "@quirekit/msfe-core";
import { createSourceBlockControls, type SourceBlockControls, type SourceInsertionControls } from "@quirekit/msfe-core";
import BlockSurface from "./blocks/surface.vue";
import OverlayHost from "./overlays/host.vue";
import DocumentLayer from "./overlays/layer.vue";
import { provideMdDocumentLayer, provideMdOverlayTarget } from "./overlays/context";
import BlockInsert from "./blocks/insertion/editor.vue";
import EmptyInsert from "./blocks/insertion/surface.vue";
import type { MdBlockInsertionRequest } from "./blocks/insertion/types";
import { mdToolbarBottom } from "../objects/geometry";
import { editMdImage } from "../objects/actions";
import type { EditorState } from "@quirekit/cm-state";
import { mdEditorKey, mdLocaleKey, mdNarrowKey, mdImageEditKey, mdPreviewEditKey } from "./context";
import type { PreviewEditRequest } from "@quirekit/msfe-markdown-extras";
import { mdEditorMessages } from "./messages";
import { createMdWorkspaceOptions } from "../workspace/preset";
import { vueMdControls, vueMdGraphics } from "./extensions";
import { documentViewport } from "./viewport";
import { mdPickerTriggers } from "./mentions/trigger";
import MentionSurface from "./mentions/surface.vue";
import TextLinkCard from "./text-links/card.vue";
import LinkContext from "./links/card.vue";
import ObjectSurface from "./objects/surface.vue";
import { withMdImageStorage } from "../images/docx";
import type { MdMentionSession } from "./mentions/types";
import { createMdSlashTrigger } from "./slash/trigger";
import SlashSurface from "./slash/surface.vue";
import type { MdSlashSession } from "./slash/types";
import type { MdEditorProps } from "./types";
import { setMdHostInsertions } from "./insertions/registry";
import type { MdEditableView, MdEditorView } from "../types";
import MdProse from "./prose.vue";
import { expandedCodeComponents } from "@quirekit/incremark/vue";
import Toolbar from "./toolbar/toolbar.vue";
import FloatingToolbar from "./toolbar/floating.vue";
import MobileDock from "./mobile/dock.vue";
import MobileSelection from "./mobile/selection.vue";
import { useRetainedSelection } from "./selection/retained";
import { useNarrowToolbar } from "./toolbar/presentation";
import OutlinePanel from "./outline/panel.vue";
import OutlineToggle from "./outline/toggle.vue";
import { useOutlineLayout } from "./outline/layout";
import { railStyle } from "../outline/rails";
import { useMdOutline } from "./outline/use-outline";
import { setMdView } from "../presentation/mode";
import DialogEditor from "./dialogs/editor.vue";
import ShortcutsDialog from "./shortcuts/dialog.vue";
import { dispatchChromeIntent } from "./toolbar/intent";
import { createDialogIntent, createPreviewIntent } from "./dialogs/intent";
import type { MdDialogIntent, MdDialogKind } from "./dialogs/types";
import FileDialog from "./files/dialog.vue";
import { captureMdFile } from "../workspace/files";
import type { MdFileIntent, MdFileMode } from "./files/types";
import { mdCommentLookup } from "./mentions/controller";
import PanelHost from "./panels/host.vue";
import { mdPanelButtons } from "../panels/session";
import type { MdEditorPanelLayout } from "../panels/types";
import { setMdDocumentTitle } from "./files/name";
import { setMdImageStorage } from "../images/diagram";
import { focusMdProjection, mdDocumentTheme, nextMdView, prepareMdDocument } from "../workspace/view";
import "./editor.css";
const props = withDefaults(defineProps<MdEditorProps>(), {
  locale: "zh-CN", readOnly: false, toolbar: true, blockControls: true, slashMenu: true, view: "document", layout: "embedded", outline: false, selectionToolbar: true, outlinePosition: "start",
  // Vue casts an absent Boolean-union prop to false; omission must keep containers installed.
  /** @returns Explicit default options, distinct from disabling the feature. */
  containers: () => ({}),
  /** @returns Enabled product extras rather than Vue's absent-Boolean coercion. */
  extras: () => ({}),
});
const emit = defineEmits<{
  /** Incremental source change; persist by reading only when needed. */ change: [event: MsfeChangeEvent];
  /** Original creation or runtime error for host diagnostics. */ error: [error: unknown];
  /** Persist the template reference alongside the host document, outside Markdown and history. */ "update:exportStyle": [reference: ExportTemplateReference];
  /** The view shortcut asks for the next view; bind with `v-model:view` to let it switch. */ "update:view": [view: MdEditorView];
}>();
const slots = useSlots(), libraryOpen = shallowRef(false), shortcutsOpen = shallowRef(false);
const exportTemplate = useExportTemplateSelection(props, reference => emit('update:exportStyle', reference));
const hasTemplatePicker = computed(() => !!props.templates && !!slots['export-templates']);
/** Conversion policy without the converter, shared by Word files and format exporters. */
const filePolicy = computed(() => {
  const { converter, ...policy } = props.docx || { converter: undefined };
  void converter;
  return withMdImageStorage(policy, props.images);
});
const parent = shallowRef<HTMLElement | null>(null), state = shallowRef<EditorState>();
const toolbarElement = shallowRef<HTMLElement | null>(null), root = shallowRef<HTMLElement | null>(null);
const mobileDock = shallowRef<InstanceType<typeof MobileDock>>(), narrow = shallowRef(false);
const mobileSelection = shallowRef<InstanceType<typeof MobileSelection>>();
const intent = shallowRef<MdDialogIntent>();
const linkContextOpen = shallowRef(false);
const file = shallowRef<MdFileIntent>();
const mention = shallowRef<MdMentionSession>();
const blockControls = shallowRef<SourceBlockControls | null>(null);
const blockMenu = shallowRef(false);
const emptyControls = shallowRef<SourceInsertionControls | null>(null), emptyMenu = shallowRef(false);
const overlayTarget = provideMdOverlayTarget(), documentLayer = provideMdDocumentLayer();
/** @returns Height of the sticky toolbar that document-layer surfaces dock beneath. */
function stickyTop(): number {
  const toolbar = toolbarElement.value;
  if (!toolbar || toolbarMode.value !== "fixed" || narrow.value || props.layout !== "document") return 0;
  return mdToolbarBottom(toolbar);
}
/** @returns Client y of the fixed toolbar's bottom edge right now, whether it sits in flow or sticks; 0 without one. */
function chromeBottom(): number {
  const toolbar = toolbarElement.value;
  return toolbar && toolbarMode.value === "fixed" && !narrow.value ? toolbar.getBoundingClientRect().bottom : 0;
}
const blockInsert = shallowRef<MdBlockInsertionRequest>();
const slashSession = shallowRef<MdSlashSession | null>(null), slashSurface = shallowRef<InstanceType<typeof SlashSurface>>();
const slash = createMdSlashTrigger({
  enabled: () => props.slashMenu && !narrow.value && !intent.value && !file.value && !mention.value && !blockInsert.value && !libraryOpen.value && !blockMenu.value && !emptyMenu.value,
  change: session => { slashSession.value = session; }, keydown: event => slashSurface.value?.handleKeydown(event) ?? false,
});
const failed = shallowRef(false);
const toolbarMode = computed(() => props.toolbar === false ? "none" : props.toolbar === "floating" ? "floating" : "fixed");
const text = computed(() => mdEditorMessages[props.locale]);
/** Comment workspace installed by the host; read once on mount. */
const commentPlugin = props.comments || null;
const reading = computed(() => props.view === "reading");
// The editor keeps its last editable view while the reading view renders the same state, so selection and history survive.
const editableView = shallowRef<MdEditableView>(props.view === "reading" ? "document" : props.view);
watch(() => props.view, value => { if (value !== "reading") editableView.value = value; });
const { editor, host } = useMsfeEditor(parent, () => ({
  ...createMdWorkspaceOptions(props, {
    locale: props.locale, controls: vueMdControls, graphics: vueMdGraphics,
    viewport: documentViewport(() => toolbarElement.value, () => mobileDock.value?.getElement() ?? null, () => mobileSelection.value?.getTaskElement() ?? mobileDock.value?.getTaskElement() ?? null),
    shortcut: runShortcut, slash: slash.extension, edit: openPreviewEditor,
    blocks: () => createSourceBlockControls({
      change: value => { blockControls.value = value; if (!value || value.dragging) blockMenu.value = false; },
      openMenu: value => { blockControls.value = value; blockMenu.value = true; },
      insertionChange: value => { emptyControls.value = value; if (!value) emptyMenu.value = false; },
      openInsertionMenu: value => { emptyControls.value = value; emptyMenu.value = true; },
    }),
    comments: commentPlugin ? commentPlugin.extensions({ locale: props.locale, openDraft: openCommentDraft }) : [],
    pickers: mdPickerTriggers(
      !!props.mentions, !!props.documentLinks,
      kind => !!(kind === "document" ? props.documentLinks : props.mentions) && !intent.value && !file.value && !mention.value && !blockInsert.value,
      value => { mention.value = value; },
    ),
  }),
  searchPanel: VueComponentViewRenderer<SearchPanelProps>(SearchPanel),
  onChange: event => emit("change", event),
  onError: error => { failed.value = true; emit("error", error); },
}));
/** @param id - Documented toolbar intent. @returns Whether the key ran it through the same entry as the toolbar button. */
function runShortcut(id: string): boolean {
  const owner = editor.value;
  if (!owner) return false;
  if (id === "shortcuts") { shortcutsOpen.value = true; return true; }
  if (owner.state.readOnly) return false;
  dispatchChromeIntent(owner, id, props.locale, owner.captureTarget(), { edit, file: openFile, template: () => { libraryOpen.value = true; } });
  return true;
}
/** @param request - Validated formula or text-diagram source. @returns Whether the source dialog opened. */
function openPreviewEditor(request: PreviewEditRequest): boolean {
  if (intent.value || file.value || blockInsert.value) return false;
  const next = createPreviewIntent(request);
  if (!next) return false;
  intent.value = next; return true;
}
useNarrowToolbar(() => editor.value, narrow);
// Downloads are named after the host title; the accessible fallback label is not a document title.
watch([editor, () => props.label], ([owner, label]) => { if (owner) setMdDocumentTitle(owner, label); }, { immediate: true });
watch([editor, () => props.images], ([owner, images]) => { if (owner) setMdImageStorage(owner, images); }, { immediate: true });
/** Host contacts as the comment field's @ lookup. */
const commentMentions = computed(() => mdCommentLookup(props.mentions));
const comments = commentPlugin?.setup({ editor: () => editor.value ?? undefined, state: () => state.value, root,
  wide: () => props.layout === "document" && !narrow.value, narrow: () => narrow.value, reading: () => reading.value, locale: () => props.locale, mentions: () => commentMentions.value }) ?? null;
const linkContextEnabled = computed(() => !intent.value && !file.value && !mention.value && !blockInsert.value && !libraryOpen.value
  && !blockMenu.value && !emptyMenu.value && !slashSession.value && !comments?.drafting.value && !mobileDock.value?.active);
/** @returns Whether a comment draft opened for the selection; also bound to Mod-Alt-M. */
function openCommentDraft(): boolean { return comments?.openDraft() ?? false; }
const outlineOpen = shallowRef(false);
const outlineLayout = useOutlineLayout(root, toolbarElement, () => props.outline && props.layout === "document" && !narrow.value, () => comments?.layout.value === "side", () => props.outlinePosition);
const outlinePresented = computed(() => outlineLayout.mode.value === "side" || outlineLayout.mode.value === "toggle" && outlineOpen.value);
const outline = useMdOutline({ editor: () => editor.value ?? undefined, presented: () => outlinePresented.value,
  untitled: () => text.value.untitledHeading, readingLine: outlineLayout.readingLine });
/** @param id - Heading chosen in the outline popover. */
function navigateOutline(id: string): void { outline.navigate(id); outlineOpen.value = false; }
/** Pins the collapsed outline back beside the document. */
function expandOutline(): void { outlineLayout.collapsed.value = false; }
// Host panels, such as an assistant, dock at the document's end; one is open at a time.
const openPanel = shallowRef<string | null>(props.panels?.find(panel => panel.defaultOpen)?.id ?? null);
/** @param id - Panel to show, or the open one to hide. */
function togglePanel(id: string): void { openPanel.value = openPanel.value === id ? null : id; }
// An open panel may widen or take the start of the page; another panel, or none, docks it back at the end.
const panelLayout = shallowRef<MdEditorPanelLayout>("side");
watch(openPanel, () => { panelLayout.value = "side"; });
const panelButtons = computed(() => mdPanelButtons(props.panels));
const documentGeneration = shallowRef(0);
const outlineLabels = computed(() => ({ outline: text.value.outline, expand: text.value.expandOutline, empty: text.value.emptyOutline }));
const rails = computed(() => railStyle({ blockControls: props.blockControls, outline: outlineLayout.mode.value, outlinePosition: props.outlinePosition,
  comments: comments?.layout.value === "side", toolbarHeight: outlineLayout.toolbarHeight.value }));
provide(mdEditorKey, editor);
provide(mdNarrowKey, narrow);
provide(mdLocaleKey, computed(() => props.locale));
provide(mdPreviewEditKey, openPreviewEditor);
provide(mdImageEditKey, range => {
  if (!editor.value) return;
  editMdImage(editor.value, range, target => edit("image", target), props.imageEdit);
});
useRetainedSelection(editor);
// Dialogs (data view, whiteboard, flowchart, mind map) mount their own app; they read the host theme through the editor element.
const hostTheme = useQuireKitTheme();
// Keep the measured editor and reading elements as direct children of the document layout.
const documentStyle = computed(() => props.layout === "document" ? createUiThemeOverrideStyle(mdDocumentTheme, hostTheme?.value) : undefined);
watch(editor, (value, _previous, cleanup) => {
  if (!value) return;
  bindMdDialogTheme(value.element, () => hostTheme?.value);
  setMdHostInsertions(value, props.insertions ?? []);
  state.value = value.state;
  let lifetime = value.documentScope;
  // Bounded immutable references drive toolbar state; no per-keystroke Markdown string.
  cleanup(value.subscribeState({ select: next => next, change: next => {
    if (lifetime !== value.documentScope) {
      lifetime = value.documentScope;
      documentGeneration.value++;
      panelLayout.value = "side";
      file.value = undefined; intent.value = undefined; mention.value = undefined;
      blockInsert.value = undefined; libraryOpen.value = false; exportTemplate.reset();
    }
    state.value = next;
  } }));
  // Start with a calm document presentation; focus is only taken after a user action.
  prepareMdDocument(value);
}, { immediate: true });
watch([editableView, () => props.readOnly] as const, ([view, readOnly]) => { if (editor.value) setMdView(editor.value, view, readOnly); });
const reader = shallowRef<HTMLElement | null>(null);
watch(() => props.view, (value, _, cleanup) => {
  if (editor.value) cleanup(focusMdProjection(editor.value, value === "reading" ? reader.value : null));
}, { flush: "post" });
/** @param event - Native key pressed anywhere inside the editor. */
function switchView(event: KeyboardEvent): void {
  const next = nextMdView(event, props.view, root.value);
  if (next) emit("update:view", next);
}
watch(() => props.mentions, source => { if (!source) mention.value = undefined; });
watch(() => [props.slashMenu && !narrow.value, intent.value, file.value, mention.value, blockInsert.value, libraryOpen.value, blockMenu.value, emptyMenu.value] as const,
  ([enabled, ...busy]) => { if (!enabled || busy.some(Boolean)) slash.dismiss(); });
/** @param kind - Explicit toolbar dialog. @param target - Captured source intent. @param body - Optional diagram template. @returns Whether the shared task accepted this opening. */
function edit(kind: MdDialogKind, target?: MsfeTarget, body?: string): boolean {
  if (!editor.value || intent.value || file.value || mention.value || blockInsert.value || kind === "link" && !Object.hasOwn(editor.value.storage, "link")) return false;
  intent.value = createDialogIntent(editor.value, kind, target, body) ?? undefined;
  return !!intent.value;
}
/** @param mode - Explicit document import or snapshot export. @param id - Installed exporter for a format export. */
function openFile(mode: MdFileMode, id?: string): void {
  if (!editor.value || intent.value || file.value || mention.value || blockInsert.value) return;
  file.value = captureMdFile(editor.value, mode, id, props, exportTemplate.selected.value);
}
/** @param reference - Explicit selection from the host's picker. */
function chooseExportTemplate(reference: ExportTemplateReference): void {
  exportTemplate.choose(reference); libraryOpen.value = false;
  if ((file.value?.mode === 'wordExport' || file.value?.mode === 'formatExport') && props.templates) file.value = { ...file.value, templateReference: { ...reference }, templateProvider: props.templates };
}
defineExpose({ editor, openFile, showComments: () => comments?.showList(), setCommentRailVisible: (visible: boolean) => comments?.setRailVisible(visible) });
</script>
<template>
  <QuireLocaleProvider :locale="locale">
  <div ref="root" :lang="locale" :data-qk-chat-resize="layout === 'document' ? 'viewport' : 'parent'" class="md-editor qk-scrollbars min-w-0 bg-qk-surface-page" @keydown.capture="switchView" :data-layout="layout" :data-block-controls="props.blockControls"
    :data-outline="outlineLayout.mode.value === 'none' ? undefined : outlineLayout.mode.value" :data-comments="comments?.layout.value === 'side' ? 'side' : undefined" :data-rails="rails ? '' : undefined"
    :data-outline-position="outlineLayout.mode.value === 'none' ? undefined : props.outlinePosition" :data-panel-open="openPanel ?? undefined"
    :data-panel-layout="openPanel !== null && panelLayout !== 'side' ? panelLayout : undefined" :style="rails">
    <div v-if="editor && state && (panelButtons.length || slots['compact-actions'] || (toolbarMode === 'fixed' && !reading))" ref="toolbarElement"
      class="md-editor__toolbar" @click.capture="mobileSelection?.dismissActions()" :data-tools-only="narrow || reading || toolbarMode !== 'fixed' || undefined">
      <Toolbar v-if="toolbarMode === 'fixed' && !reading" v-show="!narrow" :active="!narrow" :editor="editor" :state="state" :locale="locale" :mentions="mentions" :docx="!!docx" :exporters="props.exporters ?? []"
        :template-name="hasTemplatePicker ? exportTemplate.name.value : undefined" @template="libraryOpen = true" @edit="edit" @file="openFile" @insert="blockInsert = $event"
        @comment="openCommentDraft" @comments="comments?.showList()" @comment-step="comments?.step($event)" @document-comment="comments?.openDocumentDraft()" @shortcuts="shortcutsOpen = true" />
      <!-- Keep host pickers mounted across rotation so open tasks retain their state and focus. -->
      <div v-if="slots['compact-actions']" class="md-editor__compact-actions"><slot name="compact-actions" /></div>
      <div v-if="panelButtons.length" class="md-editor__panel-toggles">
        <QuireIconButton v-for="panel in panelButtons" :key="panel.id" :label="panel.label[locale]" :title="panel.label[locale]"
          :aria-pressed="openPanel === panel.id" :aria-expanded="openPanel === panel.id" size="sm" :variant="openPanel === panel.id ? 'soft' : 'ghost'"
          @mousedown.prevent @click="togglePanel(panel.id)"><QuireIcon :name="panel.icon" :size="16" /></QuireIconButton>
      </div>
    </div>
    <div v-if="failed" class="md-editor__document md-editor__error grid min-w-0 gap-qk-group p-qk-group">
      <QuireAlert color="danger" role="alert" :title="editor ? text.editorError : text.editorStartError"
        :description="editor ? text.editorErrorHint : text.editorStartErrorHint" :closable="!!editor"
        @close="failed = false; editor?.focus()" />
      <QuireProseSource v-if="!editor" :code="markdown" language="markdown" filename="document.md" />
    </div>
    <div v-if="slots.header" class="md-editor__document md-editor__header"><slot name="header" /></div>
    <div v-show="!reading" ref="parent" class="md-editor__document" :style="documentStyle" :data-has-header="!!slots.header || undefined" :data-has-footer="!!slots.footer || undefined" />
    <div v-if="reading && state" ref="reader" :style="documentStyle" tabindex="-1" class="md-editor__document md-editor__reading outline-none" data-md-reading><MdProse :key="documentGeneration" :state="state" :locale="locale" :components="expandedCodeComponents" /></div>
    <div v-if="slots.footer" class="md-editor__document md-editor__footer"><slot name="footer" /></div>
    <component :is="comments.documentSection" v-if="comments?.documentSection && !reading" class="md-editor__document" />
    <aside v-if="editor && outlineLayout.mode.value !== 'none'" class="md-editor__outline" :aria-label="text.outline">
      <div class="md-editor__outline-sticky">
        <template v-if="outlineLayout.mode.value === 'side'">
          <div class="md-editor__outline-title qk-layout-caption">
            <span aria-hidden="true">{{ text.outline }}</span>
            <QuireIconButton :label="text.collapseOutline" size="sm" variant="ghost" @click="outlineLayout.collapsed.value = true">
              <QuireIcon :name="outlineLayout.presentation.value.closeIcon" :size="16" />
            </QuireIconButton>
          </div>
          <OutlinePanel :tree="outline.tree.value" :active="outline.active.value" :label="text.outline" :empty="text.emptyOutline" @navigate="outline.navigate" />
        </template>
        <OutlineToggle v-else v-model:open="outlineOpen" :pinnable="outlineLayout.pinnable.value" :placement="outlineLayout.presentation.value.placement"
          :tree="outline.tree.value" :active="outline.active.value" :labels="outlineLabels" @expand="expandOutline" @navigate="navigateOutline" />
      </div>
    </aside>
    <aside v-if="comments && comments.layout.value === 'side' && !reading" class="md-editor__comments" :aria-label="text.comments">
      <component :is="comments.rail" />
    </aside>
    <component :is="comments.list" v-if="comments" />
    <template v-if="editor">
      <PanelHost v-for="panel in props.panels ?? []" :key="`${documentGeneration}:${panel.id}`" :panel="panel" :editor="editor" :locale="locale" :open="openPanel === panel.id"
        :layout="openPanel === panel.id ? panelLayout : 'side'" @close="openPanel = null" @layout="panelLayout = $event" />
    </template>
    <VueNodeViewHost :host="host" />
    <MobileSelection v-if="editor && state && !reading" ref="mobileSelection" :editor="editor" :state="state" :locale="locale" :root="root" :fixed="layout === 'document'" :enabled="narrow && !intent && !file && !mention && !blockInsert && !libraryOpen && !blockMenu && !emptyMenu && !mobileDock?.active"
      :commentable="!!comments?.writable.value" :selection-actions="props.selectionActions" @comment="openCommentDraft" />
    <MobileDock v-if="toolbarMode !== 'none' && editor && state && !reading" ref="mobileDock" :editor="editor" :state="state" :locale="locale" :visible="narrow" :fixed="layout === 'document'" :root="root"
      :mentions="mentions" :docx="!!docx" :exporters="props.exporters ?? []" :template-name="hasTemplatePicker ? exportTemplate.name.value : undefined"
      @edit="edit" @file="openFile" @template="libraryOpen = true" @comments="comments?.showList()" @insert="blockInsert = $event" />
    <DocumentLayer @target="documentLayer = $event">
      <BlockSurface v-if="blockControls && !intent && !file && !mention && !blockInsert" :controls="blockControls" :locale="locale" :mentions="!!mentions" v-model:open="blockMenu" @insert="blockInsert = $event" />
      <EmptyInsert v-if="emptyControls && !intent && !file && !mention && !blockInsert" :controls="emptyControls" :locale="locale" :mentions="!!mentions" :mention-source="mentions" v-model:open="emptyMenu" @insert="blockInsert = $event" />
      <ObjectSurface v-if="editor && state" :editor="editor" :state="state" :locale="locale" :enabled="!intent && !file && !mention && !blockInsert && !libraryOpen" :sticky-top="stickyTop" />
      <FloatingToolbar v-if="(toolbarMode === 'floating' || toolbarMode === 'fixed' && props.selectionToolbar) && editor && state && !reading" :editor="editor" :state="state" :locale="locale" :mentions="mentions"
        :commentable="!!comments?.writable.value || !!props.selectionActions?.length" :selection-actions="props.selectionActions" :enabled="!narrow && !intent && !file && !mention && !blockInsert && !libraryOpen && !blockMenu && !emptyMenu && !slashSession && !comments?.drafting.value" @edit="edit" @file="openFile" :sticky-top="stickyTop" @comment="openCommentDraft" />
      <SlashSurface v-if="slashSession" ref="slashSurface" :session="slashSession" :locale="locale" :mentions="!!mentions" :chrome-bottom="chromeBottom" @close="slash.dismiss" @insert="blockInsert = $event" />
      <MentionSurface v-if="mention && editor && (mention.kind === 'document' ? documentLinks : mentions)" :editor="editor" :session="mention" :chrome-bottom="chromeBottom"
        :source="(mention.kind === 'document' ? documentLinks?.search : mentions)!" :kind="mention.kind" :locale="locale" @close="mention = undefined" />
    </DocumentLayer>
    <OverlayHost @target="overlayTarget = $event">
      <BlockInsert v-if="blockInsert && state" :request="blockInsert" :state="state" :locale="locale" :mentions="mentions" @close="blockInsert = undefined" />
      <LinkContext v-if="editor" v-model:open="linkContextOpen" :editor="editor" :enabled="linkContextEnabled" :locale="locale" :narrow="narrow" @edit="edit('link', $event)" />
      <TextLinkCard v-if="editor && linkContextEnabled && !linkContextOpen" :editor="editor" :locale="locale" :preview="documentLinks?.preview" />
    </OverlayHost>
    <DialogEditor v-if="intent && editor && state" :intent="intent" :editor="editor" :state="state" :locale="locale" :images="images" :documents="documentLinks?.search" @close="intent = undefined" />
    <FileDialog v-if="file && editor && state" :intent="file" :editor="editor" :state="state" :options="filePolicy" :converter="docx ? docx.converter : undefined" :features="{ containers, extras }" :locale="locale"
      :template-picker="hasTemplatePicker" @template="libraryOpen = true" @close="file = undefined" />
    <ShortcutsDialog v-model:open="shortcutsOpen" :locale="locale" :comments="!!comments" :block-menu="!!props.blockControls" />
    <slot v-if="libraryOpen && templates" name="export-templates" :provider="templates" :selected="exportTemplate.selected.value"
      :choose="chooseExportTemplate" :close="() => libraryOpen = false" />
  </div>
  </QuireLocaleProvider>
</template>
