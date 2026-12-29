<script setup lang="ts">
import { useMindEditorMessages } from "./messages";
import { computed, onBeforeUnmount, ref, shallowRef } from "vue";
import { createTheme, quireIconRegistry } from "@quirekit/ui";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireIconProvider, QuireThemeProvider } from "@quirekit/ui/vue";
import { commitEditorGraph } from "@quirekit/editor-ui/controls";
import type { MindMapEditor } from "@quirekit/mind-map-simple";
import type { MindMapDialogOptions } from "../runtime/dialog/types";
import { mindDialogActions } from "../runtime/dialog/actions";
import MindEditor from "./editor.vue";
import FeedbackDialog from "./feedback/dialog.vue";
import type { MindEditorHandle } from "./workspace/types";

const { t, failure } = useMindEditorMessages();
const props = defineProps<Omit<MindMapDialogOptions, "signal">>();
const emit = defineEmits<{ /** Releases the host target. */ close: [] }>();
const fallback = createTheme(), theme = computed(() => props.theme ?? fallback);
const editor = shallowRef<MindMapEditor>(), busy = ref(false), error = ref("");
const workbench = ref<MindEditorHandle>(), recoveryPending = ref(false);
let alive = true;
const lifetime = new AbortController();
const actions = computed(() => mindDialogActions(t,props.uploadPreview));
/** @returns Publication and lifetime-bound recovery cleanup for this save attempt. */
async function save(): Promise<void> {
  const current = editor.value; if (!current || busy.value || recoveryPending.value) return;
  busy.value = true; error.value = "";
  try {
    const result = await commitEditorGraph({...actions.value,request:props.request,engine:current,
      owner:props.ownerDocument,background:theme.value.color.surface.page,signal:lifetime.signal,
      accepted:() => workbench.value?.finishRecovery()});
    if (!alive) return;
    if (result === "saved") emit("close");
    else error.value = actions.value.text[result];
  } catch (reason) { if (alive) error.value = failure(reason); }
  finally { if (alive) busy.value = false; }
}
/** Clears only this task's observed local draft after explicit user cancellation. */
async function cancel(): Promise<void> {
  if (busy.value) return;
  busy.value = true; await workbench.value?.finishRecovery(); if (alive) emit("close");
}
onBeforeUnmount(() => { alive = false; lifetime.abort(); });
/** @returns The retained draft's input owner after a save failure closes. */
function feedbackFocus(): HTMLElement | null {
  editor.value?.focus();
  return props.ownerDocument.activeElement as HTMLElement | null;
}
</script>
<template>
  <QuireThemeProvider :theme="theme"><QuireIconProvider :registry="quireIconRegistry">
    <QuireDialogRoot :open="true" :close-on-escape="false" :close-on-interact-outside="false" @update:open="open => { if (!open && !busy) void cancel(); }">
      <QuireDialogContent :title="actions.text.title" size="max" class="qk-mind-dialog" :show-close="!busy" :busy="busy">
        <div class="qk-mind-dialog__workspace"><MindEditor ref="workbench" :document="request.document.document" :title="request.document.title" :recovery="recovery" :theme="theme" @ready="editor = $event" @recovery-pending="recoveryPending = $event" /></div>
        <FeedbackDialog :message="error" :title="t('saveFailed')" :final-focus-el="feedbackFocus" @close="error = ''" />
        <!-- Preserve native input focus until Save checks composition ownership. -->
        <template #footer><QuireButton variant="ghost" :disabled="busy" @click="cancel">{{ actions.text.cancel }}</QuireButton><QuireButton variant="solid" color="primary" :disabled="!editor || busy || recoveryPending" @pointerdown.prevent @click.stop="save">{{ busy ? actions.text.saving : actions.text.save }}</QuireButton></template>
      </QuireDialogContent>
    </QuireDialogRoot>
  </QuireIconProvider></QuireThemeProvider>
</template>
