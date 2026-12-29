<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { DrawingGradient } from "@quirekit/drawing-geometry";
import { QuireIcon, QuireIconButton } from "@quirekit/ui/vue";
import {
  addPaintStop, editPaintStop, minimumPaintStops, movePaintStopKey, paintGradientImage, paintMessage, paintOpacity, paintStopPosition, paintTransparency, removePaintStop,
  type PaintLocale, type PaintStopEdit
} from "../../paint-settings";
import PaintColor from "./color.vue";
import PaintNumber from "./number.vue";
const props = defineProps<{
  /** Language of the labels. */
  locale: PaintLocale;
  /** Gradient whose stops are edited. */
  gradient: DrawingGradient;
  /** Whether editing is blocked. */
  disabled?: boolean;
}>();
const emit = defineEmits<{
  /** New stops by position. */
  change: [stops: DrawingGradient["stops"]];
}>();
const active = ref(0), bar = ref<HTMLElement>();
// A held stop moves here only; letting go changes the gradient, so that one drag is one change.
const held = ref<DrawingGradient["stops"]>();
const stops = computed(() => held.value ?? props.gradient.stops), stop = computed(() => stops.value[Math.min(active.value, stops.value.length - 1)]!);
const image = computed(() => paintGradientImage({ ...props.gradient, stops: stops.value, type: "linear", angle: 0, scaled: false }, 256, 1));
watch(() => stops.value.length, length => { active.value = Math.min(active.value, length - 1); });
/** @param edit - Changed stops. */
function apply(edit: PaintStopEdit): void {
  active.value = edit.active;
  if (edit.stops !== stops.value) emit("change", edit.stops);
}
/** @param change - Changed properties of the active stop. */
function edit(change: Partial<DrawingGradient["stops"][number]>): void { apply(editPaintStop(stops.value, active.value, change)); }
/** @param event - Pointer pressed on a stop. @param index - The stop. */
function grab(event: PointerEvent, index: number): void {
  active.value = index;
  held.value = stops.value;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
/** @param event - Pointer that holds a stop. */
function drag(event: PointerEvent): void {
  if (!held.value) return;
  const position = paintStopPosition(event.clientX, bar.value!.getBoundingClientRect());
  if (position === stop.value.position) return;
  const next = editPaintStop(held.value, active.value, { position });
  active.value = next.active;
  held.value = next.stops;
}
/** Lets go of a stop. */
function release(): void {
  const next = held.value;
  held.value = undefined;
  if (next && next !== props.gradient.stops) emit("change", next);
}
/** @param event - Key pressed on a stop. */
function key(event: KeyboardEvent): void {
  const next = movePaintStopKey(stops.value, active.value, event.key);
  if (!next) return;
  event.preventDefault();
  apply(next);
}
</script>
<template>
  <div class="qk-paint">
    <div ref="bar" class="qk-paint__bar" :title="paintMessage(locale, 'stopsHelp')" @click.self="disabled || apply(addPaintStop(stops, paintStopPosition($event.clientX, bar!.getBoundingClientRect())))">
      <i :style="{ backgroundImage: image }" />
      <button v-for="(item, index) in stops" :key="index" type="button" class="qk-paint__stop" :disabled="disabled"
        :aria-label="`${paintMessage(locale, 'stop')} ${index + 1}, ${Math.round(item.position * 100)}%`" :aria-pressed="index === active"
        :style="{ left: `${item.position * 100}%`, '--qk-paint-stop': item.color }"
        @pointerdown="grab($event, index)" @pointermove="drag" @pointerup="release" @pointercancel="held = undefined" @focus="held || (active = index)" @keydown="key" />
    </div>
    <div class="qk-paint__line">
      <PaintColor :label="paintMessage(locale, 'color')" :value="stop.color" :disabled="disabled" @change="edit({ color: $event })" />
      <PaintNumber :label="paintMessage(locale, 'position')" :value="Math.round(stop.position * 100)" :min="0" :max="100" :disabled="disabled" @change="edit({ position: $event / 100 })" />
      <PaintNumber :label="paintMessage(locale, 'transparency')" :value="paintTransparency(stop.opacity)" :min="0" :max="100" :disabled="disabled" @change="edit({ opacity: paintOpacity($event) })" />
      <QuireIconButton :label="paintMessage(locale, 'removeStop')" size="sm" variant="ghost" :disabled="disabled || stops.length <= minimumPaintStops"
        @click="apply(removePaintStop(stops, active))"><QuireIcon name="trash" /></QuireIconButton>
    </div>
  </div>
</template>
