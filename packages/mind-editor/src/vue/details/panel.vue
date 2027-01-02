<script setup lang="ts">
import { useMindEditorMessages } from "../messages";
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { QuireButton, QuireCollapsible, QuireCombobox, QuireField, QuireIcon, QuireIconButton, QuireInput, QuireSelect, QuireTagsInput, QuireTextarea } from "@quirekit/ui/vue";
import type { MindMapDetailsPatch, MindMapLabelColors, MindMapTopicDetails } from "@quirekit/mind-map";
import { mindTopicKinds, mindTopicKindChoice, mindTopicLabels, mindTopicReferences, mindTopicImageSizes, mindTopicImageSize, mindLabelColorPatch } from "../../ui/details/choices";
import { parseMindProperties as parseProps } from "../../ui/files/properties";
import { applyMindTopicImage, focusMindTopicField, mindTopicFields } from "../../ui/details/fields";
import { openMindTopicLink } from "../../ui/details/panels";
import type { MindEditorDetailRequest } from "../../ui/details/types";
import type { MindEditorDetailsProps } from "./types";
import LabelColor from "./label-color.vue";
import FeedbackDialog from "../feedback/dialog.vue";
const { t, failure } = useMindEditorMessages();
const props = withDefaults(defineProps<MindEditorDetailsProps>(), { allowCustomKinds: true });
const emit = defineEmits<{ /** Closes this content consumer. */ close: []; /** Workspace draft failure. */ error: [reason: unknown] }>();
const panel = ref<HTMLElement>();
let feedbackTarget: HTMLElement | null = null;
const details = shallowRef<MindMapTopicDetails | null>(null), fileInput = ref<HTMLInputElement>();
const labelColors = shallowRef<MindMapLabelColors>({});
const link = ref(""), note = ref(""), labels = ref<string[]>([]), kind = ref(""), reference = ref("none"), props_ = ref(""), message = ref(""), uploading = ref(false);
// Queued writes are serialized by the editor, so fields stay usable while one is applied.
const disabled = computed(() => props.state.readOnly || props.state.composing);
const single = computed(() => props.state.selectedCount === 1);
const kindError = ref("");
const kinds = computed(() => {
  void props.version;
  return mindTopicKinds(props.editor.getOutline(),kind.value,props.topicKinds,t);
});
const labelChoices = computed(() => mindTopicLabels(props.labelSuggestions,labels.value));
const advancedOpen = ref(false);
const imageSizes = computed(() => mindTopicImageSizes(details.value?.image));
const references = computed(() => {
  void props.version;
  return mindTopicReferences(props.editor.getOutline(),props.state.selectedId,reference.value,t);
});
let currentId: string | null = null, generation = 0;
watch([() => props.editor, () => props.version, () => props.draftVersion, () => props.state.selectionVersion, () => props.state.busy, () => props.state.composing], () => {
  if (props.state.busy || props.state.composing) return;
  const changed = currentId !== props.state.selectedId || !single.value;
  if (changed) { currentId = props.state.selectedId; generation++; message.value = ""; }
  details.value = props.editor.getDetails(); labelColors.value = props.editor.getLabelColors();
  const patch = currentId ? props.drafts.readDetails(currentId) : {};
  const values = mindTopicFields(details.value, patch);
  link.value = values.link; note.value = values.note; labels.value = values.labels;
  kind.value = values.kind; reference.value = values.reference; props_.value = values.properties;
  if (changed) { kindError.value = ""; advancedOpen.value = values.advanced; }
}, { immediate: true });

onBeforeUnmount(() => { generation++; });

// Menu close and panel mount settle before focusing the requested field. A new
// request does not remount this form or discard edits in its other fields.
let handledRequest: MindEditorDetailRequest | null = null;
watch([() => props.request, disabled, () => props.state.selectedId], async ([request], _previous, cleanup) => {
  if (!request || request === handledRequest || disabled.value) return;
  await nextTick();
  if (request !== props.request || request.topicId !== props.state.selectedId || request === handledRequest || !panel.value?.isConnected || disabled.value) return;
  handledRequest = request;
  const cancel = focusMindTopicField(request, panel.value, fileInput.value, () => { advancedOpen.value = true; });
  if (cancel) cleanup(cancel);
}, { immediate: true, flush: "post" });

/** @param patch - Explicit content update. @param control - Optional initiating DOM control. @returns Whether the source accepted it. */
async function apply(patch: MindMapDetailsPatch, control?: EventTarget | null): Promise<boolean> {
  if (disabled.value || !props.state.selectedCount) return false;
  captureFocus(control);
  try { await props.editor.setDetails(patch); message.value = ""; return true; }
  catch (reason) { message.value = failure(reason); return false; }
}
/** @param patch - Only the field the user changed, bound to the current selection. */
function stage(patch: MindMapDetailsPatch): void {
  if (!disabled.value) props.drafts.details(props.editor.getSelectedTopicIds(), patch);
}
/** @param value - Chosen or typed kind; empty clears it. */
function chooseKind(value: string | undefined): void {
  const {kind:next,error} = mindTopicKindChoice(value,kinds.value,props.allowCustomKinds);
  if (error) { kindError.value = t(error); return; }
  kindError.value = ""; kind.value = next; void choose({ kind: next || null });
}
/** @param label - Suggested label to add. */
function addLabel(label: string): void {
  if (labels.value.length >= 20) return;
  const next = [...labels.value, label];
  labels.value = next; void choose({ labels: next });
}
/** @param label - Label to colour across the map. @param choice - Picked colour name, or the default. */
async function colorLabel(label: string, choice: string): Promise<void> {
  if (disabled.value) return;
  captureFocus();
  try { await props.editor.setLabelColors(mindLabelColorPatch(label, choice)); message.value = ""; } catch (reason) { message.value = failure(reason); }
}
/** @param patch - A complete choice, such as a picked flag; it is committed at once with any other pending fields. */
async function choose(patch: MindMapDetailsPatch): Promise<void> {
  if (disabled.value) return;
  stage(patch); captureFocus();
  try { await props.drafts.settled(); message.value = ""; } catch (reason) { message.value = failure(reason); }
}
/** @param event - Actual button intent, even when pointer focus stays on an input. @returns Completion of every captured property form. */
async function save(event: Event): Promise<void> {
  if (disabled.value) return;
  captureFocus(event.currentTarget);
  try { await props.drafts.settled(); message.value = ""; } catch (reason) { message.value = failure(reason); }
}
/** @param value - Explicit display width. @returns Proportional image sizing without replacing its source. */
async function resizeImage(value: string | undefined): Promise<void> {
  const patch = mindTopicImageSize(details.value?.image,value);
  if (patch) await apply(patch);
}
/** @param event - Initiating control. Opens only an explicitly validated address after a user gesture. */
function openLink(event: Event): void {
  captureFocus(event.currentTarget);
  try { if (panel.value) openMindTopicLink(panel.value.ownerDocument, link.value); }
  catch (reason) { message.value = failure(reason); }
}
/** @param event - Explicit local file choice. @returns Completion or harmless abandonment of a stale upload. */
async function upload(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement, file = input.files?.[0]; input.value = "";
  if (!file || !single.value || disabled.value) return;
  captureFocus();
  const ticket = ++generation, instance = props.editor;
  uploading.value = true;
  try {
    await applyMindTopicImage(instance, file, input, () => ticket === generation && props.editor === instance);
    if (ticket === generation) message.value = "";
  } catch (reason) { if (ticket === generation) message.value = failure(reason); }
  finally { uploading.value = false; }
}
/** @param control - Explicit click source; keyboard/input operations fall back to active focus. */
function captureFocus(control?: EventTarget | null): void {
  feedbackTarget = control instanceof HTMLElement ? control : panel.value?.ownerDocument.activeElement as HTMLElement | null;
}
/** @returns The still-mounted initiating control after the error closes. */
function feedbackFocus(): HTMLElement | null {
  return feedbackTarget?.isConnected ? feedbackTarget : panel.value ?? null;
}
/** @param event - Panel keys; composition retains its native ownership. */
function keydown(event: KeyboardEvent): void {
  event.stopPropagation();
  if (event.key === "Escape" && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); emit("close"); }
}
</script>

<template>
  <aside ref="panel" class="qk-mind-editor__formatting" :aria-label="t('details')" @keydown="keydown">
    <header class="qk-mind-editor__outline-header"><strong>{{ t('details') }}</strong><QuireIconButton inline class="qk-panel-close" :label="t('closeDetails')" @click="emit('close')"><QuireIcon name="close" /></QuireIconButton></header>
    <p class="qk-mind-editor__outline-note">{{ single ? t('detailsHint') : t('selectOne') }}</p>
    <div class="qk-mind-editor__formatting-fields">
      <template v-if="single">
        <QuireField v-slot="{ controlProps }" :label="t('topicLink')"><QuireInput v-bind="controlProps" data-mind-field="link" v-model="link" :placeholder="t('linkPlaceholder')" :read-only="state.readOnly" :disabled="state.composing" width="100%" @update:model-value="stage({ link: $event || null })" /></QuireField>
        <QuireButton size="sm" variant="ghost" :disabled="!link || state.composing" @click="openLink">{{ t('openLink') }}</QuireButton>
        <QuireField v-slot="{ controlProps }" :label="t('topicNote')"><QuireTextarea v-bind="controlProps" data-mind-field="note" v-model="note" :placeholder="t('addNote')" :rows="5" :maxlength="10000" :read-only="state.readOnly" :disabled="state.composing" width="100%" @update:model-value="stage({ note: $event || null })" /></QuireField>
        <QuireTagsInput data-mind-field="labels" v-model="labels" :label="t('topicLabels')" :description="t('labelsHelp')" :max="20" :max-length="64" :delimiter="/[,，、]/" blur-behavior="add" :read-only="state.readOnly" :disabled="state.composing" @update:model-value="choose({ labels: $event?.length ? $event : null })">
          <template #itemStart="{ value }"><LabelColor :label="value" :color="labelColors[value]" :disabled="disabled" @pick="colorLabel(value, $event)" /></template>
        </QuireTagsInput>
        <div v-if="labelChoices.length && !state.readOnly" class="qk-mind-editor__label-suggestions" :aria-label="t('labelSuggestions')" role="group">
          <QuireButton v-for="label in labelChoices" :key="label" size="xs" variant="soft" :disabled="state.composing || labels.length >= 20" @click="addLabel(label)">{{ label }}</QuireButton>
        </div>
      </template>
      <QuireCollapsible v-if="single" v-model:open="advancedOpen" class="qk-mind-editor__detail-advanced" :title="t('advancedDetails')" :description="t('advancedHelp')" variant="plain" size="sm">
        <div class="qk-mind-editor__detail-advanced-fields">
          <div class="qk-mind-editor__detail-choice" data-mind-field="kind">
            <span aria-hidden="true">{{ t('topicKind') }}</span>
            <QuireCombobox :label="t('topicKind')" :items="kinds" :model-value="kind || null" :placeholder="t('kindPlaceholder')" :allow-custom-value="allowCustomKinds !== false" :show-search-icon="false" :invalid="!!kindError" :read-only="state.readOnly" :disabled="state.composing" width="100%" @value-change="chooseKind" />
            <p :class="['qk-mind-editor__outline-note', kindError && 'qk-mind-editor__field-error']" :role="kindError ? 'alert' : undefined">{{ kindError || (allowCustomKinds === false ? t('kindHelpFixed') : t('kindHelp')) }}</p>
          </div>
          <div class="qk-mind-editor__detail-choice">
            <span aria-hidden="true">{{ t('topicRef') }}</span><QuireSelect data-mind-field="ref" :label="t('topicRef')" :items="references" :model-value="reference" :disabled="disabled" width="100%" @value-change="choose({ ref: !$event || $event === 'none' ? null : $event })" />
            <p class="qk-mind-editor__outline-note">{{ t('refHelp') }}</p>
          </div>
          <QuireField v-slot="{ controlProps }" :label="t('topicProps')" :description="t('propsHelp')"><QuireTextarea v-bind="controlProps" data-mind-field="props" v-model="props_" :placeholder="t('propsPlaceholder')" :rows="4" :read-only="state.readOnly" :disabled="state.composing" width="100%" @update:model-value="stage({ props: parseProps($event) })" /></QuireField>
        </div>
      </QuireCollapsible>
      <QuireButton v-if="single" :disabled="disabled" size="sm" @click="save">{{ t('applyDetails') }}</QuireButton>
      <template v-if="single">
        <img v-if="details?.image" :src="details.image.dataUrl" :alt="details.image.alt" class="qk-mind-editor__topic-image" />
        <div v-if="details?.image" class="qk-mind-editor__detail-choice"><span aria-hidden="true">{{ t('imageWidth') }}</span><QuireSelect :label="t('imageWidth')" :items="imageSizes" :model-value="String(details.image.width)" :disabled="disabled" width="100%" @value-change="resizeImage" /></div>
        <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp" hidden @change="upload" />
        <QuireButton size="sm" variant="outline" :disabled="disabled || uploading" @click="fileInput?.click()">{{ uploading ? t('readingImage') : details?.image ? t('replaceImage') : t('addImage') }}</QuireButton>
        <QuireButton v-if="details?.image" size="sm" variant="ghost" :disabled="disabled" @click="apply({ image: null }, $event.currentTarget)">{{ t('removeImage') }}</QuireButton>
      </template>
      <FeedbackDialog :message="message" :final-focus-el="feedbackFocus" @close="message = ''" />
    </div>
  </aside>
</template>
