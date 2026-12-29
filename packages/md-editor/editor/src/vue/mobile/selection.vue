<script setup lang="ts">
import { computed, shallowRef, watch } from "vue";
import type { EditorState } from "@quirekit/cm-state";
import { EditorView } from "@quirekit/cm-view";
import { sourceInputHasFocus, readSourcePresentation, type MsfeEditor } from "@quirekit/msfe-core";
import type { QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import { QuireThemeProvider, QuirePopoverRoot, QuirePopoverAnchor, QuirePopoverContent, QuireToolbar } from "@quirekit/ui/vue";
import type { MdEditorLocale, MdSelectionAction } from "../types";
import { bindMobileSelection, dismissMobileSelection, mobileClipboardTools, mobileClipboardStatusClass, mobileClipboardMessage, runMobileSelection } from "../../workspace/selection/mobile";
import { useMdOverlayTarget } from "../overlays/context";
import { useMobileClipboard } from "./clipboard/use-clipboard";
import ClipboardSurface from "./clipboard/surface.vue";
import { useMobileTaskContext } from "./context";
import { mobileFloatingTheme } from "./controls";
import { mobileSelectionActionsVisible } from "../../presentation/mobile/actions";
import "./styles.css";
const props = defineProps<{
  /** Canonical source and native layout owner. */ editor: MsfeEditor;
  /** Accepted selection, without serializing its document. */ state: EditorState;
  /** Product's narrow presentation and absence of a modal task. */ enabled: boolean;
  /** Shared control language. */ locale: MdEditorLocale;
  /** Product instance for existing task clearance. */ root?: HTMLElement | null;
  /** Only document layout has a fixed page-wide task. */ fixed?: boolean;
  /** Offers a comment action for the selection. */ commentable?: boolean;
  /** Host commands appended after the built-in actions, as text items. */ selectionActions?: readonly MdSelectionAction[] | undefined;
}>();
const emit = defineEmits<{ /** Open a comment draft for the selection. */ comment: [] }>();
const portal = useMdOverlayTarget(), position = shallowRef<{ left: string; top: string } | null>(null);
const owner = computed(() => props.editor), state = computed(() => props.state);
const clipboard = useMobileClipboard(owner, state, computed(() => props.enabled));
const { busy, fallback } = clipboard;
const error = computed(() => mobileClipboardMessage(props.locale, clipboard.error.value));
const surface = shallowRef<HTMLElement | null>(null), taskSurface = computed(() => fallback.value ? surface.value : null);
useMobileTaskContext(owner, state, taskSurface, computed(() => props.root ?? null), computed(() => !!props.fixed));
/** @returns Only the active paste task's physical obstruction. */
function getTaskElement(): HTMLElement | null { return taskSurface.value; }
/** Release the selection popover before a toolbar task opens above it.
 * Otherwise removing the popover at a breakpoint would also dismiss that task. */
function dismissActions(): void {
  if (open.value) dismissMobileSelection(props.editor);
}
defineExpose({ getTaskElement, dismissActions });
const open = computed(() => props.enabled && !busy.value && !fallback.value && mobileSelectionActionsVisible(props.state) && !!position.value && !props.state.selection.main.empty);
const items = computed(() => {
  void props.state.readOnly;
  return mobileClipboardTools(props.editor, props.locale, !!props.commentable, props.selectionActions);
});
watch(() => props.editor, (editor, _old, cleanup) => {
  const {schedule, dispose} = bindMobileSelection(editor, () => props.enabled, next => { position.value = next; });
  const stop = watch([() => props.state.selection, () => readSourcePresentation(props.state).composing, () => props.enabled,
    () => mobileSelectionActionsVisible(props.state), () => { void props.state; const view = EditorView.findFromDOM(editor.element); return !!view && sourceInputHasFocus(view); }], schedule, { immediate: true });
  cleanup(() => { stop(); dispose(); });
}, { immediate:true });
/** @param event - Action from the currently visible strip. */
function execute(event: QuireKitToolbarExecuteEvent): void {
  if (open.value) runMobileSelection(props.editor,event.value,props.selectionActions,() => emit("comment"),clipboard.execute);
}
</script>
<template>
  <QuireThemeProvider :surface="false" :overrides="mobileFloatingTheme">
    <QuirePopoverRoot :open="open" placement="top-start" :auto-focus="false" :restore-focus="false" :close-on-interact-outside="false">
      <QuirePopoverAnchor><span class="md-mobile-selection-anchor" :style="position ?? undefined" /></QuirePopoverAnchor>
      <QuirePopoverContent v-if="open" width="auto" padding="none" :show-arrow="false" :portal-target="portal ?? 'body'" class="md-mobile-selection-actions md-mobile-toolbar-panel" data-md-selection-actions @contextmenu.prevent>
        <QuireToolbar :label="locale === 'en' ? 'Selection actions' : '选区操作'" :items="items" mode="mobile" variant="elevated" overflow="visible" preserve-focus @execute="execute" />
        <p v-if="error" role="status" :class="mobileClipboardStatusClass">{{ error }}</p>
      </QuirePopoverContent>
    </QuirePopoverRoot>
  </QuireThemeProvider>
  <ClipboardSurface v-if="fallback || surface" :open="fallback" :owner="editor.element" :locale="locale" :error="error" @apply="clipboard.paste" @cancel="clipboard.cancel" @surface="surface = $event" />
</template>
