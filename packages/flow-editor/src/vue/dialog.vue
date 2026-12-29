<script setup lang="ts">
import { flowEditorFailure, resolveFlowLocale } from "../locale/resolve";
import { computed, onBeforeUnmount, ref, shallowRef } from "vue";
import { createTheme, quireIconRegistry } from "@quirekit/ui";
import { QuireLocaleProvider, QuireButton, QuireDialogContent, QuireDialogRoot, QuireIconProvider, QuireThemeProvider } from "@quirekit/ui/vue";
import { commitEditorGraph } from "@quirekit/editor-ui/controls";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import type { FlowchartDialogOptions } from "../types";
import { flowDialogActions } from "../runtime/actions";
import FlowEditor from "./editor.vue";

const props = defineProps<Omit<FlowchartDialogOptions, "signal">>();
const emit = defineEmits<{ /** Releases the host target. */ close: [] }>();
const locale = computed(() => resolveFlowLocale(props.locale));
const actions = computed(() => flowDialogActions(locale.value,props.uploadPreview));
/** @param reason - Unmodified operation failure. @returns Localized display message. */
const failure = (reason: unknown) => flowEditorFailure(locale.value, reason);
const fallback = createTheme(), theme = computed(() => props.theme ?? fallback);
const editor = shallowRef<FlowchartEditor>(), busy = ref(false), error = ref("");
let alive = true;
const lifetime = new AbortController();
/** @returns Publication or a localized failure retaining this editing session. */
async function save(): Promise<void> {
  const current = editor.value; if (!current || busy.value) return;
  busy.value = true; error.value = "";
  try {
    const result = await commitEditorGraph({...actions.value,request:props.request,engine:current,
      owner:props.ownerDocument,background:theme.value.color.surface.page,signal:lifetime.signal});
    if (!alive) return;
    if (result === "saved") emit("close"); else error.value = actions.value.text[result];
  } catch (reason) { if (alive) error.value = reason instanceof Error ? reason.message : String(reason); }
  finally { if (alive) busy.value = false; }
}
onBeforeUnmount(() => { alive = false; lifetime.abort(); });
</script>
<template>
  <QuireLocaleProvider :locale="locale"><QuireThemeProvider :theme="theme"><QuireIconProvider :registry="quireIconRegistry">
    <QuireDialogRoot :open="true" :close-on-escape="false" :close-on-interact-outside="false" @update:open="open => { if (!open && !busy) emit('close'); }">
      <QuireDialogContent :title="actions.text.title" size="max" class="qk-flow-dialog" :show-close="!busy" :busy="busy" :error-text="failure(error)">
        <div class="qk-flow-dialog__workspace"><FlowEditor :document="request.document.document" :title="request.document.title" :theme="theme" :library-store="libraryStore" @ready="editor = $event" /></div>
        <template #footer><QuireButton variant="ghost" :disabled="busy" @click="emit('close')">{{ actions.text.cancel }}</QuireButton><QuireButton variant="solid" color="primary" :disabled="!editor || busy" @pointerdown.prevent @click.stop="save">{{ busy ? actions.text.saving : actions.text.save }}</QuireButton></template>
      </QuireDialogContent>
    </QuireDialogRoot>
  </QuireIconProvider></QuireThemeProvider></QuireLocaleProvider>
</template>
