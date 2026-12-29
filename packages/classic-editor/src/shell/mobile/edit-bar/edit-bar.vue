<script setup lang="ts">
import { computed, toRef, watch } from "vue";
import { QuireEditBar } from "@quirekit/ui/vue";
import type { QuireKitEditBarKeyboardRequest, QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "@quirekit/ui";
import type { ClassicEditorRibbonTabContribution } from "../../../types";
import type { ResolvedClassicEditorCommandBarGroup } from "../../contribution/command-bar";
import { createClassicToolbarConfiguration } from "../../contribution/toolbar/configuration";
import { classicToolbarRenderers } from "../../contribution/toolbar/renderers";
import type { ClassicToolbarContext } from "../../contribution/toolbar/types";
import { useClassicEditorShellContributions } from "../../composables/use/shell-contributions";
import type { ClassicEditorShellModel } from "../../types";
import { bindSessionTab } from "../../contribution/toolbar/session";
import { classicMobileTab, createClassicEditBarEntries } from "./entries";
import { bindClassicEditBarInput } from "./focus";

const props = defineProps<{
  /** Same command owner used by the desktop ribbon. */
  model: ClassicEditorShellModel;
  /** Visible ordinary tasks in ribbon order. */
  tabs: readonly ClassicEditorRibbonTabContribution[];
  /** Resolved ribbon groups in display order. */
  groups: readonly ResolvedClassicEditorCommandBarGroup[];
  /** Live ribbon adapter shared with feature producers and menu owners. */
  adapter: ClassicToolbarContext;
}>();
/** Open edit-bar panel, shared with the ribbon so its feature producers stay active. */
const panel = defineModel<string | null>("panel", { default: null });
const emit = defineEmits<{
  /** Command intent for the ribbon's canonical execution path. */
  execute: [event: QuireKitToolbarExecuteEvent];
  /** Popup transition for the ribbon's menu owners and features. */
  openChange: [event: QuireKitToolbarOpenChangeEvent];
}>();
const { message, select, text } = useClassicEditorShellContributions(toRef(props, "model"));
const context = computed(() => props.model.context);
// The input proxy holds focus exactly while the soft keyboard can be up.
const keyboard = computed(() => context.value?.editor.isFocused ?? false);
const paragraphGroup = computed(() => props.groups.find(group => group.mobile === "paragraph"));
const outline = computed(() => select("sidebar-panel").some(contribution => contribution.side === "left"));
// Ordinary contributions belong to their full task, not the Text or Paragraph shortcuts.
const task = computed(() => panel.value === "insert" || panel.value?.startsWith("tab:") ? classicMobileTab(panel.value) : null);
const entries = computed(() => createClassicEditBarEntries({
  tabs: props.tabs, groups: props.groups, active: panel.value, outline: outline.value,
  project: groups => {
    const controls = createClassicToolbarConfiguration(groups, props.adapter);
    return task.value ? bindSessionTab(props.adapter, task.value, controls).items : controls;
  },
  tabLabel: tab => text(tab.label),
  labels: {
    text: message("text"), insert: message("insert"), outline: message("outline"),
    paragraph: paragraphGroup.value === undefined ? message("text") : text(paragraphGroup.value.label)
  }
}));
let input: ReturnType<typeof bindClassicEditBarInput> | undefined;
// The workspace owns the input guard even while its canvas is being replaced.
watch([() => context.value?.editor, () => context.value?.ownerDocument], ([editor, owner], _previous, onCleanup) => {
  if (!editor || !owner) return;
  const guard = input = bindClassicEditBarInput(editor, owner, () => panel.value !== null);
  onCleanup(() => { guard.destroy(); input = undefined; });
}, { immediate: true });

/** @param event - Edit-bar intent; the outline entry is a shell action, everything else a ribbon command. */
function execute(event: QuireKitToolbarExecuteEvent): void {
  if (event.path[0] !== "outline") {
    const editor = context.value?.editor;
    if (task.value && editor) void bindSessionTab(props.adapter, task.value, []).execute(editor, event.value, () => emit("execute", event));
    else emit("execute", event);
    return;
  }
  panel.value = null;
  context.value?.ui.toggleSidebar("left");
}

/** @param request - Keyboard transition carried out through the editor's own input. */
function keyboardRequest(request: QuireKitEditBarKeyboardRequest): void {
  const current = context.value;
  if (current === undefined) return;
  if (request === "show") {
    current.ui.closeSidebar("left");
    current.ui.closeSidebar("right");
    input?.returnToTyping(() => current.editor.view.focus());
    return;
  }
  // Releasing the editor input dismisses the keyboard; the view keeps painting the selection.
  // Touch browsers may leave focus in the input when a button is tapped, so it is released here.
  const focused = current.root.ownerDocument.activeElement as HTMLElement | null;
  if (focused !== null && current.root.contains(focused) && focused.closest(".qk-edit-bar") === null) focused.blur();
}
</script>

<template>
  <QuireEditBar v-model:panel="panel" :label="message('documentTasks')" :entries="entries" :keyboard="keyboard"
    :renderers="classicToolbarRenderers" :context="adapter" :portal-target="context?.root.ownerDocument.body ?? 'body'"
    @execute="execute" @open-change="emit('openChange', $event)" @keyboard-request="keyboardRequest" />
</template>
