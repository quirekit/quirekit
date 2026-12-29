<script setup lang="ts">
import { objectHandles as handles, objectCursor } from "../../controls/object/gesture";
import type { DrawingResizeHandle } from "@quirekit/drawing-geometry";
import { QuireIcon } from "@quirekit/ui/vue";
import type { EditorUIObjectSelectionProps } from "./types";
import "./styles.css";

// Omitted options keep their documented defaults; Vue would otherwise read an omitted boolean as false.
const props = withDefaults(defineProps<EditorUIObjectSelectionProps>(), { resizable: true, rotatable: false, rotation: 0 });
const emit = defineEmits<{ press: [handle: DrawingResizeHandle | "rotate", event: PointerEvent] }>();

/** @param handle - Pressed control. @param event - Pointer down; the host owns the gesture. */
function press(handle: DrawingResizeHandle | "rotate", event: PointerEvent): void {
  if (event.button !== 0) return;
  event.stopPropagation();
  emit("press", handle, event);
}
</script>

<!-- The one selection look every editor shares: a theme-coloured frame, round white handles ringed in the theme colour,
     and a rotate button above the frame. It fills its parent, which places and turns it; the host owns every gesture. -->
<template>
  <div class="qk-object-selection" :data-group-member="dashed || undefined">
    <template v-if="resizable">
      <button
        v-for="handle in handles" :key="handle.value" type="button" class="qk-object-selection__handle" :data-resize-handle="handle.value"
        :aria-label="locale === 'en' ? `Resize ${objectLabel ?? 'object'} (${handle.value})` : `缩放${objectLabel ?? '对象'}${handle.label}`" :style="{ left: `${handle.x * 100}%`, top: `${handle.y * 100}%`, cursor: objectCursor(handle.angle, rotation) }"
        @pointerdown="press(handle.value, $event)"
      />
    </template>
    <button v-if="rotatable" type="button" class="qk-object-selection__rotate" data-rotate-handle :aria-label="locale === 'en' ? `Rotate ${objectLabel ?? 'object'}` : `旋转${objectLabel ?? '对象'}`" @pointerdown="press('rotate', $event)">
      <QuireIcon name="rotateCw" :size="12" />
    </button>
  </div>
</template>
