<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { resizeDrawingFrame, rotateDrawingFrame, type DrawingFrame, type DrawingResizeHandle } from "@quirekit/drawing-geometry";
import type { EditorUIObjectFrameProps, EditorUIObjectHandle } from "./types";
// Omitted options keep their documented defaults; Vue would otherwise read an omitted boolean as false.
const props = withDefaults(defineProps<EditorUIObjectFrameProps>(), { lockAspectRatio: true, rotatable: false });
const emit = defineEmits<{ resize: [frame: DrawingFrame]; rotate: [frame: DrawingFrame]; preview: [frame: DrawingFrame | null] }>();
const preview = ref<DrawingFrame | null>(null);
const handles: readonly EditorUIObjectHandle[] = [
 { value: "north-west", x: 0, y: 0, cursor: "nwse-resize", label: "左上" }, { value: "north", x: .5, y: 0, cursor: "ns-resize", label: "上侧" },
 { value: "north-east", x: 1, y: 0, cursor: "nesw-resize", label: "右上" }, { value: "east", x: 1, y: .5, cursor: "ew-resize", label: "右侧" },
 { value: "south-east", x: 1, y: 1, cursor: "nwse-resize", label: "右下" }, { value: "south", x: .5, y: 1, cursor: "ns-resize", label: "下侧" },
 { value: "south-west", x: 0, y: 1, cursor: "nesw-resize", label: "左下" }, { value: "west", x: 0, y: .5, cursor: "ew-resize", label: "左侧" }
];
// Client frames are translated on scroll; refresh the offset parent with that same frame.
const origin = computed(() => { props.frame; return props.portalTarget?.getBoundingClientRect(); });
const current = computed(() => preview.value ?? props.frame);
let gesture: { element: HTMLElement; pointerId: number; point: { x: number; y: number }; handle: DrawingResizeHandle | "rotate"; frame: DrawingFrame } | null = null;
/** @param event - Pointer capture source. @param handle - Exact selected drawing handle, or the rotation handle. */
function start(event: PointerEvent, handle: DrawingResizeHandle | "rotate"): void {
 if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return;
 event.preventDefault(); event.stopPropagation(); cancel();
 gesture = { element: event.currentTarget, pointerId: event.pointerId, point: { x: event.clientX, y: event.clientY }, handle, frame: props.frame };
 gesture.element.setPointerCapture(event.pointerId);
 document.addEventListener("keydown", key, true); props.viewport.addEventListener("scroll", cancel, { passive: true }); window.addEventListener("resize", cancel);
}
/** @param event - Captured input; pointer movement never changes canonical content. */
function move(event: PointerEvent): void {
 if (!gesture || event.pointerId !== gesture.pointerId) return;
 const rotating = gesture.handle === "rotate";
 const point = { x: event.clientX, y: event.clientY }, minimumExtent = { width: 32, height: 24 };
 let frame = rotating ? rotateDrawingFrame(gesture.frame, gesture.point, point)
  : resizeDrawingFrame(gesture.frame, gesture.point, point, gesture.handle as DrawingResizeHandle,
   event.shiftKey ? props.lockAspectRatio === false : props.lockAspectRatio !== false, minimumExtent,
   { minimumExtent, maximumExtent: { width: props.maximumWidth, height: 4000 }, preserveOrigin: true, extentStep: 1 });
 // Shift snaps rotation to 15° steps.
 if (rotating && event.shiftKey) frame = { ...frame, rotation: Math.round(frame.rotation / 15) * 15 % 360 };
 preview.value = frame; emit("preview", frame);
}
/** @param event - Release of the owning pointer. */
function finish(event: PointerEvent): void {
 if (!gesture || event.pointerId !== gesture.pointerId) return;
 const rotating = gesture.handle === "rotate";
 move(event); const next = preview.value, previous = gesture.frame; cancel();
 if (next && rotating && next.rotation !== previous.rotation) emit("rotate", next);
 else if (next && !rotating && (next.rect.width !== previous.rect.width || next.rect.height !== previous.rect.height)) emit("resize", next);
}
/** @param event - Escape revokes this preview without a transaction. */
function key(event: KeyboardEvent): void { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancel(); } }
/** Releases every transient resource after cancellation, target loss or commit. */
function cancel(): void {
 const old = gesture; gesture = null; preview.value = null; emit("preview", null);
 if (old?.element.hasPointerCapture(old.pointerId)) old.element.releasePointerCapture(old.pointerId);
 document.removeEventListener("keydown", key, true); props.viewport.removeEventListener("scroll", cancel); window.removeEventListener("resize", cancel);
}
watch(() => props.identity, cancel); onBeforeUnmount(cancel);
</script>
<template>
 <Teleport :to="portalTarget ?? viewport" :disabled="!portalTarget">
 <div data-editor-object-frame :style="{ position: portalTarget ? 'absolute' : 'fixed', zIndex: 25, pointerEvents: 'none', boxSizing: 'border-box', border: '2px solid var(--qk-color-action-primary, #505bff)', left: `${current.rect.x - (origin?.left ?? 0)}px`, top: `${current.rect.y - (origin?.top ?? 0)}px`, width: `${current.rect.width}px`, height: `${current.rect.height}px`, transform: `rotate(${current.rotation}deg)` }">
  <button v-for="handle in handles" :key="handle.value" type="button" :aria-label="`缩放${objectLabel ?? '图片'}${handle.label}`" :data-resize-handle="handle.value"
   :style="{ position: 'absolute', left: `${handle.x * 100}%`, top: `${handle.y * 100}%`, width: '9px', height: '9px', padding: 0, borderRadius: '50%', border: '2px solid var(--qk-color-action-primary, #505bff)', background: 'var(--qk-color-surface-page, white)', transform: 'translate(-50%, -50%)', pointerEvents: 'auto', touchAction: 'none', cursor: handle.cursor }"
   @pointerdown="start($event, handle.value)" @pointermove="move" @pointerup="finish" @pointercancel="cancel" @lostpointercapture="cancel" />
  <button v-if="rotatable" type="button" :aria-label="`旋转${objectLabel ?? '图片'}`" data-rotate-handle
   :style="{ position: 'absolute', left: '50%', top: '-24px', width: '12px', height: '12px', padding: 0, borderRadius: '50%', border: '2px solid var(--qk-color-action-primary, #505bff)', background: 'var(--qk-color-surface-page, white)', transform: 'translate(-50%, -50%)', pointerEvents: 'auto', touchAction: 'none', cursor: 'grab' }"
   @pointerdown="start($event, 'rotate')" @pointermove="move" @pointerup="finish" @pointercancel="cancel" @lostpointercapture="cancel" />
  <output v-if="preview && current.rotation !== frame.rotation" style="position: absolute; left: 0; top: 100%; margin-top: 8px; background: var(--qk-color-surface-page); color: var(--qk-color-text-primary); padding: 4px 8px; border: 1px solid var(--qk-color-border-subtle); white-space: nowrap">{{ Math.round(current.rotation) }}°</output>
  <output v-else-if="preview" style="position: absolute; left: 0; top: 100%; margin-top: 8px; background: var(--qk-color-surface-page); color: var(--qk-color-text-primary); padding: 4px 8px; border: 1px solid var(--qk-color-border-subtle); white-space: nowrap">{{ Math.round(current.rect.width) }} × {{ Math.round(current.rect.height) }} px</output>
 </div>
 </Teleport>
</template>
