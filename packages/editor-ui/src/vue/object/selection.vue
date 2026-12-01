<script setup lang="ts">
import type { DrawingResizeHandle } from "@quirekit/drawing-geometry";
import { QuireIcon } from "@quirekit/ui/vue";
import type { EditorUIObjectSelectionProps } from "./types";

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
      <QuireIcon name="rotateCw" />
    </button>
  </div>
</template>

<style>
.qk-object-selection {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  border: 1px solid var(--qk-color-action-primary, #505bff);
  box-shadow: 0 0 0 1px rgb(255 255 255 / 0.7);
  pointer-events: none;
}
.qk-object-selection[data-group-member] { border-style: dashed; }
/* A 16px target around an 8px ring, so the handle stays small without being hard to hit. */
.qk-object-selection__handle {
  position: absolute;
  width: 16px;
  height: 16px;
  margin: -8px 0 0 -8px;
  padding: 0;
  border: 0;
  background: transparent;
  pointer-events: auto;
  touch-action: none;
}
.qk-object-selection__handle::after {
  content: "";
  position: absolute;
  inset: 4px;
  box-sizing: border-box;
  border: 1.5px solid var(--qk-color-action-primary, #505bff);
  border-radius: 50%;
  background: var(--qk-color-surface-page, #fff);
}
.qk-object-selection__handle:hover::after { background: var(--qk-color-action-primary, #505bff); }
.qk-object-selection__rotate {
  position: absolute;
  left: 50%;
  top: -30px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-left: -10px;
  padding: 0;
  box-sizing: border-box;
  border: 1px solid var(--qk-color-border-default, #dde2ea);
  border-radius: 50%;
  background: var(--qk-color-surface-page, #fff);
  color: var(--qk-color-text-secondary, #485161);
  box-shadow: var(--qk-elevation-raised, 0 1px 2px rgb(0 0 0 / 0.12));
  pointer-events: auto;
  touch-action: none;
  cursor: grab;
}
.qk-object-selection__rotate:hover { color: var(--qk-color-action-primary, #505bff); border-color: var(--qk-color-action-primary, #505bff); }
.qk-object-selection__rotate .qk-icon { width: 12px; height: 12px; }
</style>
