<script setup lang="ts">
import type { DrawingResizeHandle } from "@quirekit/drawing-geometry";
import { QuireIcon } from "@quirekit/ui/vue";
import type { EditorUIObjectSelectionProps } from "./types";
import "./styles.css";

// Omitted options keep their documented defaults; Vue would otherwise read an omitted boolean as false.
const props = withDefaults(defineProps<EditorUIObjectSelectionProps>(), { resizable: true, rotatable: false, rotation: 0, objectLabel: "对象" });
const emit = defineEmits<{ press: [handle: DrawingResizeHandle | "rotate", event: PointerEvent] }>();

const handles: readonly { readonly value: DrawingResizeHandle; readonly x: number; readonly y: number; readonly angle: number; readonly label: string }[] = [
  { value: "north-west", x: 0, y: 0, angle: 315, label: "左上" }, { value: "north", x: 0.5, y: 0, angle: 0, label: "上侧" },
  { value: "north-east", x: 1, y: 0, angle: 45, label: "右上" }, { value: "east", x: 1, y: 0.5, angle: 90, label: "右侧" },
  { value: "south-east", x: 1, y: 1, angle: 135, label: "右下" }, { value: "south", x: 0.5, y: 1, angle: 180, label: "下侧" },
  { value: "south-west", x: 0, y: 1, angle: 225, label: "左下" }, { value: "west", x: 0, y: 0.5, angle: 270, label: "左侧" }
];

/** @param angle - Direction of the handle from the frame centre, clockwise from up. @returns Resize cursor turned with the frame. */
function cursor(angle: number): string {
  const step = ((Math.round((angle + props.rotation) / 45) % 4) + 4) % 4;
  return ["ns-resize", "nesw-resize", "ew-resize", "nwse-resize"][step]!;
}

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
        :aria-label="`缩放${objectLabel}${handle.label}`" :style="{ left: `${handle.x * 100}%`, top: `${handle.y * 100}%`, cursor: cursor(handle.angle) }"
        @pointerdown="press(handle.value, $event)"
      />
    </template>
    <button v-if="rotatable" type="button" class="qk-object-selection__rotate" data-rotate-handle :aria-label="`旋转${objectLabel}`" @pointerdown="press('rotate', $event)">
      <QuireIcon name="rotateCw" :size="12" />
    </button>
  </div>
</template>
