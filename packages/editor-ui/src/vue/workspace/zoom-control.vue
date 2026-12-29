<script setup lang="ts">
import { computed, type HTMLAttributes } from "vue";
import { QuireButton, QuireSelect } from "@quirekit/ui/vue";
import { projectZoomMenu, stepZoomPreset } from "../../workspace/zoom";
import type { EditorZoomMenu } from "../../workspace/types";

const props = defineProps<EditorZoomMenu & {
  /** Accessible group and select name. */
  label: string;
  /** Decrease button name. */
  outLabel: string;
  /** Increase button name. */
  inLabel: string;
  /** Fixed change in percent. Omit for the nearest preset. */
  step?: number;
  /** Host overlay ownership on the trigger. */
  triggerProps?: Record<string, unknown>;
  /** Host locale and ownership on the popup. */
  contentProps?: HTMLAttributes;
}>();
const open = defineModel<boolean | undefined>("open", { default: undefined });
const emit = defineEmits<{ select: [value: string | undefined]; zoom: [percent: number] }>();
const items = computed(() => projectZoomMenu(props));
const wide = computed(() => !props.compact && props.modes.some(mode => mode.value === props.value));

/** @param direction - Increase or decrease the current resolved zoom. */
function change(direction: 1 | -1): void {
  const next = props.step ? props.percent + props.step * direction : stepZoomPreset(props.percent, direction);
  if (next !== undefined) emit("zoom", next);
}
</script>

<template>
  <div role="group" :aria-label="label">
    <!-- Guard mouse focus transfer only. WebKit needs an uncancelled touch pointerdown to emit click. -->
    <QuireButton variant="ghost" size="sm" :aria-label="outLabel" :disabled="percent <= 25"
      @mousedown.prevent @click="change(-1)">−</QuireButton>
    <QuireSelect v-bind="triggerProps" v-model:open="open" :model-value="value" :items="items" :label="label"
      size="sm" variant="text" :width="wide ? '160px' : '80px'" content-width="184px" placement="top-end"
      :content-props="contentProps ?? {}" @update:model-value="emit('select', $event)" />
    <QuireButton variant="ghost" size="sm" :aria-label="inLabel" :disabled="percent >= 400"
      @mousedown.prevent @click="change(1)">+</QuireButton>
  </div>
</template>
