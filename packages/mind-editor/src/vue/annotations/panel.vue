<script setup lang="ts">
import { useMindEditorMessages } from "../messages";
import { computed, ref, shallowRef, watch } from "vue";
import { QuireButton, QuireColorPicker, QuireIcon, QuireIconButton, QuireInput } from "@quirekit/ui/vue";
import { mindMapAnnotationTopics, type MindMapAnnotation } from "@quirekit/mind-map";
import type { MindEditorAnnotationProps } from "./types";
import { mindEditorAnnotationColors } from "../../ui/annotations";

const { t } = useMindEditorMessages();
const props = defineProps<MindEditorAnnotationProps>();
const emit = defineEmits<{ /** Close intent. */ close: []; /** Active command failure. */ error: [reason: unknown] }>();
const entries = shallowRef<readonly MindMapAnnotation[]>([]);
const currentId = ref(""), text = ref(""), color = ref<string>();
const selected = computed(() => entries.value.find(item => item.id === currentId.value));
const unavailable = computed(() => props.state.busy || props.state.composing);
const disabled = computed(() => unavailable.value || props.state.readOnly);
const labels = computed(() => ({ relation: t("relationship"), summary: t("summary"), boundary: t("boundary") }));
const icons = { relation: "mindRelation", summary: "mindSummary", boundary: "mindBoundary" } as const;
const swatches = mindEditorAnnotationColors;

watch([() => props.editor, () => props.version, () => props.draftVersion, () => props.state.busy, () => props.state.composing], () => {
  if (unavailable.value) return;
  try {
    entries.value = props.editor.getAnnotations();
    const entry = selected.value ? props.drafts.readAnnotation(currentId.value) ?? selected.value : undefined;
    text.value = entry?.text ?? ""; color.value = entry?.color;
  } catch (reason) { emit("error", reason); }
}, { immediate: true });
// The panel edits whatever annotation is selected on the canvas.
watch(() => props.state.selectedAnnotation?.id, (id) => {
  currentId.value = id ?? "";
  const item = selected.value;
  if (item) { const value = props.drafts.readAnnotation(item.id) ?? item; text.value = value.text; color.value = value.color; }
}, { immediate: true });

/** @param item - Annotation chosen in the list; it is selected and shown on the canvas. */
async function choose(item: MindMapAnnotation): Promise<void> {
  if (unavailable.value) return;
  try {
    await props.editor.reveal(mindMapAnnotationTopics(item)[0]!, false);
    props.editor.selectAnnotation(item.id); props.editor.focus();
  } catch (reason) { emit("error", reason); }
}
/** @param next - Fields to change on the selected annotation. @returns Completion of the one undoable update. */
async function apply(next: { readonly text?: string; readonly color?: string | undefined }): Promise<void> {
  if (!selected.value || disabled.value) return;
  const { color: previous, ...base } = props.drafts.readAnnotation(currentId.value) ?? selected.value;
  const nextColor = "color" in next ? next.color : previous;
  props.drafts.annotation({ ...base, text: next.text ?? text.value, ...(nextColor ? { color: nextColor } : {}) });
  try { await props.drafts.settled(); } catch (reason) { emit("error", reason); }
}
/** Keeps the typed caption as a recoverable draft until it is saved. */
function stageText(): void {
  if (selected.value && !disabled.value) props.drafts.annotation({ ...(props.drafts.readAnnotation(currentId.value) ?? selected.value), text: text.value });
}
/** Saves the caption once typing ends, not on every key. */
function commitText(): void { if (selected.value && text.value !== selected.value.text) void apply({ text: text.value }); }
/** @param value - Chosen color, or undefined for the theme color. */
function pickColor(value: string | undefined): void { color.value = value; void apply({ color: value }); }
/** @returns Completion of deleting the selected annotation. */
async function remove(): Promise<void> {
  if (!selected.value || disabled.value) return;
  try { await props.editor.removeAnnotation(selected.value.id); currentId.value = ""; } catch (reason) { emit("error", reason); }
}
/** @param event - Panel-local keys; native IME owns composition keys. */
function keydown(event: KeyboardEvent): void {
  event.stopPropagation();
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === "Enter" && (event.target as Element).tagName === "INPUT") { event.preventDefault(); commitText(); }
  else if (event.key === "Escape") { event.preventDefault(); emit("close"); }
}
</script>

<template>
  <aside class="qk-mind-editor__formatting" :aria-label="t('annotations')" @keydown="keydown">
    <header class="qk-mind-editor__outline-header">
      <strong>{{ selected ? labels[selected.kind] : t('annotations') }}</strong>
      <QuireIconButton :label="t('closeAnnotations')" variant="ghost" size="sm" @click="emit('close')"><QuireIcon name="close" /></QuireIconButton>
    </header>
    <div v-if="selected" class="qk-mind-editor__formatting-fields">
      <label class="qk-mind-editor__annotation-field"><span>{{ t('annotationText') }}</span>
        <QuireInput v-model="text" :aria-label="t('annotationText')" :placeholder="t('untitled')" :maxlength="160" :disabled="disabled" width="100%"
          @update:model-value="stageText" @blur="commitText" />
      </label>
      <div class="qk-mind-editor__annotation-field"><span>{{ t('color') }}</span>
        <div class="qk-mind-editor__swatches" role="radiogroup" :aria-label="t('annotationColor')">
          <button v-for="swatch in swatches" :key="swatch.value ?? 'default'" type="button" role="radio" class="qk-mind-editor__swatch"
            :aria-checked="(color ?? null) === (swatch.value ?? null)" :aria-label="t(swatch.label)" :title="t(swatch.label)" :disabled="disabled"
            :style="{ '--swatch': swatch.value ?? 'var(--qk-mind-accent, var(--qk-color-action-primary))' }" @click="pickColor(swatch.value)" />
          <QuireColorPicker :label="t('customColor')" :model-value="color ?? '#4855ec'" :show-alpha="false" :disabled="disabled"
            :reset-label="t('resetBlue')" :reset-active="!color" @commit="pickColor($event)" @reset="pickColor(undefined)" />
        </div>
      </div>
      <QuireButton size="sm" variant="ghost" color="danger" class="qk-mind-editor__annotation-delete" :disabled="disabled" @click="remove">
        <template #leading><QuireIcon name="trash" /></template>{{ t('removeAnnotation') }}
      </QuireButton>
    </div>
    <template v-else>
      <p class="qk-mind-editor__outline-note">{{ entries.length ? t('annotationPick') : t('emptyAnnotations') }}</p>
      <div class="qk-mind-editor__outline-scroll">
        <ul class="qk-mind-editor__results">
          <li v-for="entry in entries" :key="entry.id">
            <QuireButton variant="ghost" color="neutral" class="qk-mind-editor__annotation-entry" :disabled="unavailable" @click="choose(entry)">
              <template #leading><QuireIcon :name="icons[entry.kind]" /></template>{{ entry.text || t('untitled') }}<template #trailing><small>{{ labels[entry.kind] }}</small></template>
            </QuireButton>
          </li>
        </ul>
      </div>
    </template>
  </aside>
</template>
