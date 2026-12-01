<script setup lang="ts">
import { computed, onBeforeUnmount } from "vue";
import { QuirePresetGallery } from "@quirekit/ui/vue";
import { drawingShapeCatalog, type DrawingPresetName } from "@quirekit/drawing-geometry";
import { createDrawingShapePreview } from "../../shapes/preview";
import type { EditorUIShapePreview } from "../../shapes/types";

const props = defineProps<{
  /** Accessible gallery label. */ readonly label: string;
  /** Interface language for group and shape names. Defaults to Chinese. */ readonly locale?: "zh-CN" | "en";
  /** Presets offered by the host; omitted offers the whole catalog. */ readonly presets?: readonly DrawingPresetName[];
}>();
const emit = defineEmits<{
  /** A shape was chosen. */ select: [preset: DrawingPresetName];
  /** The shape under the pointer or the keyboard highlight changed; null once neither rests on a shape. */ highlight: [preset: DrawingPresetName | null];
}>();
// Mounted only while the gallery is open, so thumbnails are computed per opening and never retained by a closed toolbar.
const previews = new Map<string, EditorUIShapePreview>();
const groups = computed(() => {
  const offered = props.presets ? new Set(props.presets) : undefined, english = props.locale === "en";
  return drawingShapeCatalog.map(group => ({ id: group.id, label: group.label[english ? 1 : 0],
    items: group.items.filter(([preset]) => !offered || offered.has(preset)).map(([value, chinese, name]) => ({
      value, label: english ? name : chinese })) }))
    .filter(group => group.items.length);
});
/** @param value - Preset identity. @returns Cached thumbnail. */
function preview(value: string): EditorUIShapePreview {
  let result = previews.get(value);
  if (!result) previews.set(value, result = createDrawingShapePreview(value as DrawingPresetName));
  return result;
}
let highlighted: DrawingPresetName | null = null;
/** @param value - Shape now highlighted in one group, or null when that group lost its highlight. */
function highlight(value: string | null | undefined): void {
  const next = (value ?? null) as DrawingPresetName | null;
  // Moving between groups clears the left group after the entered one is highlighted; only leaving the gallery clears it.
  if (next === null || next === highlighted) return;
  highlighted = next;
  emit("highlight", next);
}
/** @param event - Pointer over the gallery; the listbox highlights only by keyboard, so the pointer's shape is read here. */
function pointerOver(event: PointerEvent): void {
  const option = (event.target as Element | null)?.closest<HTMLElement>('[role="option"][data-value]');
  if (option && (event.currentTarget as Element).contains(option)) highlight(option.dataset.value);
}
/** Clears the highlight once the pointer or the focus leaves the gallery. */
function clearHighlight(): void {
  if (highlighted === null) return;
  highlighted = null;
  emit("highlight", null);
}
// A gallery closed with a shape highlighted leaves nothing highlighted behind.
onBeforeUnmount(clearHighlight);
/** @param event - Focus leaving an element inside the gallery. */
function focusOut(event: FocusEvent): void {
  if (!(event.currentTarget as Element).contains(event.relatedTarget as Node | null)) clearHighlight();
}
/** @param value - Committed gallery choice. */
function select(value: string): void {
  const preset = groups.value.flatMap(group => group.items).find(item => item.value === value)?.value;
  if (preset) emit("select", preset);
}
</script>

<template>
  <section class="qk-editor-shape-gallery" :aria-label="label" @pointerover="pointerOver" @pointerleave="clearHighlight" @focusout="focusOut">
    <QuirePresetGallery v-for="group in groups" :key="group.id" :data-shape-category="group.id" :label="group.label"
      :items="group.items" :model-value="null" presentation="icons" :max-columns="12" @select="select" @update:highlighted-value="highlight">
      <template #preview="{ item }">
        <svg :viewBox="preview(item.value).viewBox" width="18" height="18" aria-hidden="true"
          stroke-width="1" stroke-linejoin="round" stroke-linecap="round">
          <path v-for="(path, index) in preview(item.value).paths" :key="index"
            :d="path.d" :fill="path.fill ? 'currentColor' : 'none'"
            :stroke="path.stroke ? 'currentColor' : 'none'" vector-effect="non-scaling-stroke" />
        </svg>
      </template>
    </QuirePresetGallery>
    <slot />
  </section>
</template>
