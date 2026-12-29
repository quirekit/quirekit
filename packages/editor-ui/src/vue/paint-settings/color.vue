<script setup lang="ts">
import { QuireColorPicker } from "@quirekit/ui/vue";
import { readPaintColor } from "../../paint-settings";
defineProps<{
  /** Name of the color. */
  label: string;
  /** `#RRGGBB` color. */
  value: string;
  /** Whether editing is blocked. */
  disabled?: boolean;
}>();
const emit = defineEmits<{
  /** Another `#RRGGBB` color. */
  change: [color: string];
}>();
/** @param color - CSS color from the picker. */
function commit(color: string): void {
  const next = readPaintColor(color);
  if (next) emit("change", next);
}
</script>
<template>
  <div class="qk-paint__color"><span>{{ label }}</span>
    <QuireColorPicker :label="label" :show-alpha="false" :allow-reset="false" :disabled="disabled ?? false" :model-value="value" size="sm" @commit="commit" /></div>
</template>
