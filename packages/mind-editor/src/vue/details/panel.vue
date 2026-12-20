<script setup lang="ts">
import { useMindEditorMessages } from "../messages";
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { QuireButton, QuireCollapsible, QuireCombobox, QuireField, QuireIcon, QuireIconButton, QuireInput, QuireSelect, QuireTagsInput, QuireTextarea } from "@quirekit/ui/vue";
import { readMindMapLink, type MindMapDetailsPatch, type MindMapTopicDetails } from "@quirekit/mind-map";
import { readMindEditorImage } from "../../ui/image";
import type { MindEditorDetailsProps, MindEditorDetailRequest } from "./types";
import FeedbackDialog from "../feedback/dialog.vue";
const { t, failure } = useMindEditorMessages();
const props = withDefaults(defineProps<MindEditorDetailsProps>(), { allowCustomKinds: true });
const emit = defineEmits<{ /** Closes this content consumer. */ close: []; /** Workspace draft failure. */ error: [reason: unknown] }>();
const panel = ref<HTMLElement>();
let feedbackTarget: HTMLElement | null = null;
const details = shallowRef<MindMapTopicDetails | null>(null), fileInput = ref<HTMLInputElement>();
const link = ref(""), note = ref(""), labels = ref<string[]>([]), kind = ref(""), reference = ref("none"), props_ = ref(""), message = ref(""), uploading = ref(false);
// Queued writes are serialized by the editor, so fields stay usable while one is applied.
const disabled = computed(() => props.state.readOnly || props.state.composing);
const single = computed(() => props.state.selectedCount === 1);
const KIND_PATTERN = /^[a-z][a-z0-9-]{0,31}$/u;
const kindError = ref("");
// Host-offered kinds first, then kinds this map already uses, so a typo does not silently start a new kind.
const kinds = computed(() => {
  void props.version;
  const offered = (props.topicKinds ?? []).filter(item => KIND_PATTERN.test(item.value)).map(item => ({ value: item.value, label: item.label ?? item.value,
    ...(item.label ? { description: item.description ? `${item.value} · ${item.description}` : item.value } : item.description ? { description: item.description } : {}),
    keywords: [item.value] }));
  const known = new Set(offered.map(item => item.value));
  const used = [...new Set([...props.editor.getOutline().flatMap(entry => entry.kind ? [entry.kind] : []), ...(kind.value ? [kind.value] : [])])]
    .filter(value => !known.has(value)).map(value => ({ value, label: value, ...(offered.length ? { group: t("kindsInMap") } : {}) }));
  return [...offered, ...used];
});
const labelChoices = computed(() => [...new Set(props.labelSuggestions ?? [])].filter(label => label.trim() && !labels.value.includes(label)));
// Advanced fields start open when the topic already uses one of them.
const advancedOpen = ref(false);
const imageSizes = computed(() => [...new Set([128, 192, 256, 384, 512, details.value?.image?.width ?? 256])]
  .filter(width => !details.value?.image || width * details.value.image.height / details.value.image.width <= 512)
  .sort((a, b) => a - b).map(width => ({ value: String(width), label: `${width} px` })));
// Topics another topic may refer to; a reference to a deleted topic stays selectable so it can be seen and cleared.
const references = computed(() => {
  void props.version;
  const entries = props.editor.getOutline().filter(entry => entry.id !== props.state.selectedId)
    .map(entry => ({ value: entry.id, label: entry.text || t("emptyTopic") }));
  const missing = reference.value !== "none" && !entries.some(entry => entry.value === reference.value)
    ? [{ value: reference.value, label: t("missingRef", { id: reference.value }) }] : [];
  return [{ value: "none", label: t("noRef") }, ...missing, ...entries];
});
let currentId: string | null = null, generation = 0;
watch([() => props.editor, () => props.version, () => props.draftVersion, () => props.state.selectionVersion, () => props.state.busy, () => props.state.composing], () => {
  if (props.state.busy || props.state.composing) return;
  const changed = currentId !== props.state.selectedId || !single.value;
  if (changed) { currentId = props.state.selectedId; generation++; message.value = ""; }
  details.value = props.editor.getDetails();
  const patch = currentId ? props.drafts.readDetails(currentId) : {};
  link.value = ("link" in patch ? patch.link : details.value?.link) ?? "";
  note.value = ("note" in patch ? patch.note : details.value?.note) ?? "";
  labels.value = [...(("labels" in patch ? patch.labels : details.value?.labels) ?? [])];
  kind.value = ("kind" in patch ? patch.kind : details.value?.kind) ?? "";
  reference.value = ("ref" in patch ? patch.ref : details.value?.ref) ?? "none";
  props_.value = formatProps(("props" in patch ? patch.props : details.value?.props) ?? undefined);
  if (changed) { kindError.value = ""; advancedOpen.value = !!(kind.value || reference.value !== "none" || props_.value); }
}, { immediate: true });

/** @param value - Topic properties. @returns One `key=value` line per property. */
function formatProps(value: Readonly<Record<string, string>> | undefined): string {
  return Object.entries(value ?? {}).map(([key, text]) => `${key}=${text}`).join("\n");
}
/** @param text - Edited `key=value` lines; blank lines are ignored and a line without `=` is a key with empty text. @returns Properties, or null when empty. */
function parseProps(text: string): Record<string, string> | null {
  const entries = text.split("\n").map(line => line.trim()).filter(Boolean).map(line => {
    const at = line.indexOf("=");
    return at < 0 ? [line, ""] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  });
  return entries.length ? Object.fromEntries(entries) : null;
}
onBeforeUnmount(() => { generation++; });

// Menu close and panel mount settle before focusing the requested field. A new
// request does not remount this form or discard edits in its other fields.
let handledRequest: MindEditorDetailRequest | null = null;
watch([() => props.request, disabled], async ([request]) => {
  if (!request || request === handledRequest || disabled.value) return;
  await nextTick();
  if (request !== props.request || request === handledRequest || !panel.value?.isConnected || disabled.value) return;
  handledRequest = request;
  if (["kind", "ref", "props"].includes(request.field) && !advancedOpen.value) { advancedOpen.value = true; await nextTick(); }
  if (request.field === "image") fileInput.value?.click();
  else {
    const field = panel.value.querySelector<HTMLElement>(`[data-mind-field="${request.field}"]`);
    (field?.matches("input,textarea,button") ? field : field?.querySelector<HTMLElement>("input,textarea,button"))?.focus({ preventScroll: true });
  }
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
  const next = value?.trim().toLowerCase() ?? "";
  if (next && !KIND_PATTERN.test(next)) { kindError.value = t("kindInvalid"); return; }
  if (next && props.allowCustomKinds === false && !kinds.value.some(item => item.value === next)) { kindError.value = t("kindNotOffered"); return; }
  kindError.value = ""; kind.value = next; void choose({ kind: next || null });
}
/** @param label - Suggested label to add. */
function addLabel(label: string): void {
  if (labels.value.length >= 20) return;
  const next = [...labels.value, label];
  labels.value = next; void choose({ labels: next });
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
  const image = details.value?.image, width = Number(value);
  if (!image || !Number.isFinite(width)) return;
  await apply({ image: { ...image, width, height: Math.max(1, Math.round(width * image.height / image.width)) } });
}
/** @param event - Initiating control. Opens only an explicitly validated address after a user gesture. */
function openLink(event: Event): void {
  captureFocus(event.currentTarget);
  try { window.open(readMindMapLink(link.value), "_blank", "noopener,noreferrer"); }
  catch (reason) { message.value = failure(reason); }
}
/** @param event - Explicit local file choice. @returns Completion or harmless abandonment of a stale upload. */
async function upload(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement, file = input.files?.[0]; input.value = "";
  if (!file || !single.value || disabled.value) return;
  captureFocus();
  const ticket = ++generation, id = props.state.selectedId!, instance = props.editor;
  uploading.value = true;
  try {
    const image = await readMindEditorImage(file, input.ownerDocument);
    if (ticket !== generation || props.state.selectedId !== id || props.editor !== instance) return;
    await instance.setDetails({ image }, [id]); message.value = "";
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
        <QuireTagsInput data-mind-field="labels" v-model="labels" :label="t('topicLabels')" :description="t('labelsHelp')" :max="20" :max-length="64" :delimiter="/[,，、]/" blur-behavior="add" :read-only="state.readOnly" :disabled="state.composing" @update:model-value="stage({ labels: $event?.length ? $event : null })" />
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
