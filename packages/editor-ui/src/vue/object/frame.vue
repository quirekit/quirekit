<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { previewDrawingGesture } from "../../controls/object/gesture";
import type { DrawingFrame, DrawingResizeHandle } from "@quirekit/drawing-geometry";
import EditorUISelection from "./selection.vue";
import type { EditorUIObjectFrameProps } from "./types";
import "./styles.css";
// Omitted options keep their documented defaults; Vue would otherwise read an omitted boolean as false.
const props = withDefaults(defineProps<EditorUIObjectFrameProps>(), { lockAspectRatio: true, rotatable: false });
const emit = defineEmits<{ resize: [frame: DrawingFrame]; rotate: [frame: DrawingFrame]; preview: [frame: DrawingFrame | null] }>();
const preview = ref<DrawingFrame | null>(null);
// Client frames are translated on scroll; refresh the offset parent with that same frame.
const origin = computed(() => { props.frame; return props.portalTarget?.getBoundingClientRect(); });
const current = computed(() => preview.value ?? props.frame);
let gesture: { element: HTMLElement; pointerId: number; point: { x: number; y: number }; handle: DrawingResizeHandle | "rotate"; frame: DrawingFrame } | null = null;
/** @param event - Pointer capture source. @param handle - Exact selected drawing handle, or the rotation handle. */
function start(event: PointerEvent, handle: DrawingResizeHandle | "rotate"): void {
 if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return;
 event.preventDefault(); event.stopPropagation(); cancel();
 gesture = { element: event.currentTarget, pointerId: event.pointerId, point: { x: event.clientX, y: event.clientY }, handle, frame: props.frame };
 // The selection's controls only report presses; the gesture listens on the pressed control.
 for (const [type, listener] of [["pointermove", move], ["pointerup", finish], ["pointercancel", cancel], ["lostpointercapture", cancel]] as const) gesture.element.addEventListener(type, listener as EventListener);
 gesture.element.setPointerCapture(event.pointerId);
 document.addEventListener("keydown", key, true); props.viewport.addEventListener("scroll", cancel, { passive: true }); window.addEventListener("resize", cancel);
}
/** @param event - Captured input; pointer movement never changes canonical content. */
function move(event: PointerEvent): void {
 if (!gesture || event.pointerId !== gesture.pointerId) return;
 const frame = previewDrawingGesture(gesture, event, props.maximumWidth, props.lockAspectRatio);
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
 old?.element.removeEventListener("pointermove", move); old?.element.removeEventListener("pointerup", finish);
 old?.element.removeEventListener("pointercancel", cancel); old?.element.removeEventListener("lostpointercapture", cancel);
 if (old?.element.hasPointerCapture(old.pointerId)) old.element.releasePointerCapture(old.pointerId);
 document.removeEventListener("keydown", key, true); props.viewport.removeEventListener("scroll", cancel); window.removeEventListener("resize", cancel);
}
watch(() => props.identity, cancel); onBeforeUnmount(cancel);
</script>
<template>
 <Teleport :to="portalTarget ?? viewport" :disabled="!portalTarget">
 <div data-editor-object-frame :style="{ position: portalTarget ? 'absolute' : 'fixed', zIndex: 25, pointerEvents: 'none', boxSizing: 'border-box', left: `${current.rect.x - (origin?.left ?? 0)}px`, top: `${current.rect.y - (origin?.top ?? 0)}px`, width: `${current.rect.width}px`, height: `${current.rect.height}px`, transform: `rotate(${current.rotation}deg)` }">
  <EditorUISelection :locale="locale" :rotatable="rotatable" :rotation="current.rotation" :object-label="objectLabel ?? (locale === 'en' ? 'image' : '图片')" @press="(handle, event) => start(event, handle)" />
  <output v-if="preview && current.rotation !== frame.rotation" class="qk-editor-object-measurement">{{ Math.round(current.rotation) }}°</output>
  <output v-else-if="preview" class="qk-editor-object-measurement">{{ Math.round(current.rect.width) }} × {{ Math.round(current.rect.height) }} px</output>
 </div>
 </Teleport>
</template>
