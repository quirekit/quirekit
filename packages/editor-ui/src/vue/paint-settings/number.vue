<script setup lang="ts">
import { ref, watch } from "vue";
import { QuireField, QuireInputNumber } from "@quirekit/ui/vue";
const props = defineProps<{
  /** Visible name with its unit. */
  label: string;
  /** Current value. */
  value: number;
  /** Smallest value. */
  min: number;
  /** Largest value. */
  max: number;
  /** Step of the arrow keys. */
  step?: number;
  /** Whether editing is blocked. */
  disabled?: boolean;
}>();
const emit = defineEmits<{
  /** Another value within the bounds. */
  change: [value: number];
}>();
// Unfinished text such as "1." stays while it is typed.
const text = ref(String(props.value));
watch(() => props.value, value => { if (Number(text.value) !== value) text.value = String(value); });
/** @param next - Typed number; out of bounds or unfinished ones are left alone. */
function change(next: number): void {
  if (Number.isFinite(next) && next >= props.min && next <= props.max && next !== props.value) emit("change", next);
}
</script>
<template>
  <QuireField v-slot="{ controlProps }" :label="label" width="100%" :disabled="disabled">
    <QuireInputNumber v-bind="controlProps" :label="label" size="sm" width="100%" :min="min" :max="max" :step="step ?? 1" :disabled="disabled"
      v-model="text" @value-change="change($event.valueAsNumber)" @value-commit="text = String(value)" />
  </QuireField>
</template>
