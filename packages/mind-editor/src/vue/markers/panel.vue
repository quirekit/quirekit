<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { QuireIcon, QuireIconButton } from "@quirekit/ui/vue";
import type { MindMapDetailsPatch } from "@quirekit/mind-map";
import { useMindEditorMessages } from "../messages";
import FeedbackDialog from "../feedback/dialog.vue";
import MarkerPicker from "./picker.vue";
import type { MindEditorMarkerValues } from "../../ui/formatting/types";
import { focusMindMarker, mindMarkerHint, mindMarkerValues } from "../../ui/formatting/markers";
import type { MindEditorMarkersPanelProps } from "./types";
const { t, failure } = useMindEditorMessages();
const props = defineProps<MindEditorMarkersPanelProps>();
const emit = defineEmits<{ /** Closes the panel. */ close: [] }>();
const panel = ref<HTMLElement>();
const values = shallowRef<MindEditorMarkerValues>({}), message = ref("");
let feedbackTarget: HTMLElement | null = null;

// Several selected topics show no current markers; a pick sets that group on all of them.
watch([() => props.editor, () => props.version, () => props.state.selectionVersion, () => props.state.busy], () => {
  if (props.state.busy) return;
  values.value = mindMarkerValues(props.editor.getDetails());
}, { immediate: true });

let stopFocus: (() => void) | undefined;
onMounted(() => { if (panel.value) stopFocus = focusMindMarker(panel.value); });
onBeforeUnmount(() => stopFocus?.());
/** @param patch - One group's marker, or null to clear it, for every selected topic. */
async function pick(patch: MindMapDetailsPatch): Promise<void> {
  if (props.state.readOnly || props.state.composing || !props.state.selectedCount) return;
  values.value = { ...values.value, ...patch };
  feedbackTarget = panel.value?.ownerDocument.activeElement as HTMLElement | null;
  try { await props.editor.setDetails(patch); message.value = ""; }
  catch (reason) { message.value = failure(reason); }
}
/** @returns The still-mounted initiating control after the error closes. */
function feedbackFocus(): HTMLElement | null { return feedbackTarget?.isConnected ? feedbackTarget : panel.value ?? null; }
/** @param event - Panel keys stay out of canvas shortcuts; Escape closes. */
function keydown(event: KeyboardEvent): void {
  event.stopPropagation();
  if (event.key === "Escape" && !event.isComposing) { event.preventDefault(); emit("close"); }
}
</script>

<template>
  <aside ref="panel" class="qk-mind-editor__formatting" :aria-label="t('topicMarkers')" @keydown="keydown">
    <header class="qk-mind-editor__outline-header"><strong>{{ t('topicMarkers') }}</strong><QuireIconButton inline class="qk-panel-close" :label="t('closeMarkers')" @click="emit('close')"><QuireIcon name="close" /></QuireIconButton></header>
    <p class="qk-mind-editor__outline-note">{{ mindMarkerHint(state.selectedCount, t) }}</p>
    <div class="qk-mind-editor__formatting-fields">
      <MarkerPicker :values="values" :disabled="state.composing || !state.selectedCount" :read-only="state.readOnly" @pick="pick" />
      <FeedbackDialog :message="message" :final-focus-el="feedbackFocus" @close="message = ''" />
    </div>
  </aside>
</template>
