<script setup lang="ts">
import { computed, onBeforeUnmount } from "vue";
import { QuirePresetGallery } from "@quirekit/ui/vue";
import type { DrawingPresetName } from "@quirekit/drawing-geometry";
import { createShapeGalleryHighlight, projectShapeGallery, shapeGalleryLayout } from "../../shapes/gallery";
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
const groups = computed(() => projectShapeGallery(props.presets, props.locale));
const gallery = createShapeGalleryHighlight(() => groups.value, preset => emit("highlight", preset));
onBeforeUnmount(gallery.clear);
/** @param value - Preset identity. @returns Cached thumbnail. */
function preview(value: string): EditorUIShapePreview {
  let result = previews.get(value);
  if (!result) previews.set(value, result = createDrawingShapePreview(value as DrawingPresetName));
  return result;
}
/** @param event - Delegate pointer hit testing across listboxes. */
function pointerOver(event: PointerEvent): void {
  gallery.pointerOver(event.target, event.currentTarget as Element);
}
/** @param event - Focus leaving an element inside the gallery. */
function focusOut(event: FocusEvent): void {
  if (!(event.currentTarget as Element).contains(event.relatedTarget as Node | null)) gallery.clear();
}
/** @param value - Committed gallery choice. */
function select(value: string): void {
  const preset = gallery.resolve(value);
  if (preset) emit("select", preset);
}
</script>

<template>
  <section class="qk-editor-shape-gallery" :aria-label="label" @pointerover="pointerOver" @pointerleave="gallery.clear" @focusout="focusOut">
    <QuirePresetGallery v-for="group in groups" :key="group.id" :data-shape-category="group.id" :label="group.label"
      :items="group.items" :model-value="null" presentation="icons" :max-columns="shapeGalleryLayout.columns" @select="select" @update:highlighted-value="gallery.highlight">
      <template #preview="{ item }">
        <svg :viewBox="preview(item.value).viewBox" :width="shapeGalleryLayout.size" :height="shapeGalleryLayout.size" aria-hidden="true"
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
