<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import type { SealStroke } from "@quirekit/seal";
import { paintSignatureStrokes } from "@quirekit/seal/browser";

const props = defineProps<{
  /** Strokes in millimetres. */ modelValue: readonly SealStroke[];
  /** Ink colour. */ color: string;
  /** Accessible name of the pad. */ label: string;
  /** Whether the pad is temporarily frozen while saving. */ disabled?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [strokes: readonly SealStroke[]] }>();
/** Pad size in millimetres; pointer positions are converted to these units. */
const width = 120, height = 45;
const canvas = ref<HTMLCanvasElement>();
let current: { x: number; y: number; pressure: number }[] | undefined, pointerId: number | undefined;

/** @param event - Pointer. @returns Point in pad millimetres. */
function point(event: PointerEvent): { x: number; y: number; pressure: number } {
  const rect = canvas.value!.getBoundingClientRect();
  return { x: Math.max(0, Math.min(width, (event.clientX - rect.left) / rect.width * width)), y: Math.max(0, Math.min(height, (event.clientY - rect.top) / rect.height * height)),
    pressure: event.pointerType === "pen" && event.pressure > 0 ? event.pressure : 0.5 };
}

/** Redraws every stroke, so the pad always shows the model. */
function paint(): void {
  const element = canvas.value, context = element?.getContext("2d");
  if (!element || !context) return;
  const scale = element.width / width;
  context.setTransform(scale, 0, 0, scale, 0, 0); context.clearRect(0, 0, width, height);
  paintSignatureStrokes(context, [...props.modelValue, ...current ? [{ points: current }] : []], { color: props.color });
}

/** @param event - Press. Starts a stroke and keeps the pointer for it. */
function down(event: PointerEvent): void {
  if (props.disabled || event.button !== 0 || pointerId !== undefined) return;
  event.preventDefault(); pointerId = event.pointerId;
  canvas.value!.setPointerCapture(event.pointerId);
  current = [point(event)]; paint();
}
/** @param event - Movement. Extends the stroke. */
function move(event: PointerEvent): void { if (current && event.pointerId === pointerId) { append(event); paint(); } }
/** @param event - Pointer sample, including the exact release point. */
function append(event: PointerEvent): void {
  const next = point(event), last = current?.at(-1);
  if (last && (last.x !== next.x || last.y !== next.y)) current!.push(next);
}
/** @param event - Final captured pointer position. */
function up(event: PointerEvent): void {
  if (!current || event.pointerId !== pointerId) return;
  append(event);
  const stroke = { points: current };
  current = undefined; pointerId = undefined;
  emit("update:modelValue", [...props.modelValue, stroke]);
}
/** Discards the in-progress stroke when the browser cancels its pointer session. */
function cancel(): void { current = undefined; pointerId = undefined; paint(); }

onMounted(() => { const element = canvas.value!; element.width = width * 8; element.height = height * 8; paint(); });
watch(() => [props.modelValue, props.color], paint);
</script>

<template>
  <canvas ref="canvas" class="qk-editor-signature-pad" role="img" :aria-label="label" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="cancel" />
</template>

<style>
.qk-editor-signature-pad { display: block; width: 100%; aspect-ratio: 120 / 45; border: 1px dashed var(--qk-color-border-default);
  border-radius: var(--qk-radius-control); background: #fff; touch-action: none; cursor: crosshair; }
</style>
