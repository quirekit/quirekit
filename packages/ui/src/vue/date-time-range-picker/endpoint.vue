<script setup lang="ts">
import { computed } from "vue";
import { DateInput, type DateInputDateValue } from "@ark-ui/vue/date-input";
import PickerValue from "../shared/picker/value.vue";
import SegmentedInputRoot from "../shared/segmented-input/root.vue";
import { CivilDateTimeFormatter } from "../../components/date-time-picker/formatter";
import { parseCivilDateTime, serializeCivilDateTime } from "../../components/date-time-picker/value";
import type { DateTimeRangeEndpointProps } from "../../components/date-time-range-picker/types";
import { useQuireKitLocale } from "../locale-provider/context";
const props = defineProps<DateTimeRangeEndpointProps>();
const emit = defineEmits<{ /** Complete or incomplete endpoint, without affecting its sibling. */ "update:modelValue": [value: string | null] }>();
const locale = useQuireKitLocale();
const formatter = computed(() => new CivilDateTimeFormatter(locale.value, props.granularity, props.hourCycle));
const dates = computed(() => {
  const date = parseCivilDateTime(props.modelValue);
  if (props.granularity === "minute" && date && date.second !== 0) throw new TypeError("Minute precision cannot hide non-zero seconds; use granularity=second.");
  return date ? [date] : [];
});
const bindings = computed(() => ({ ...(props.name ? { name: props.name } : {}), ...(props.form ? { form: props.form } : {}), placeholderValue: parseCivilDateTime(props.placeholderValue ?? "2000-01-01 00:00:00")! }));
/** @param values - Complete Ark segments, or empty when this endpoint is incomplete. */
function update(values: DateInputDateValue[]): void { if (!props.disabled && !props.readOnly) emit("update:modelValue", serializeCivilDateTime(values[0], props.granularity)); }
</script>
<template>
  <SegmentedInputRoot class="qk-date-time-range-picker__endpoint qk-date-time-range-picker__active-endpoint" :model-value="dates" :formatter="formatter" :granularity="granularity" time-zone="UTC" :disabled="disabled" :read-only="readOnly" :required="required" :invalid="invalid" v-bind="bindings" @update:model-value="update">
    <DateInput.Label class="sr-only">{{ label }}</DateInput.Label>
    <DateInput.Control class="qk-date-time-range-picker__endpoint-control">
      <DateInput.Context v-slot="date"><PickerValue kind="date-time" :segments="date.getSegments()" :label="label" :endpoint="endpoint" :described-by="describedBy" :disabled="disabled" :read-only="readOnly" :required="required" :invalid="invalid" /></DateInput.Context>
    </DateInput.Control>
    <DateInput.HiddenInput :value="formValue ?? ''" />
  </SegmentedInputRoot>
</template>
