<script setup lang="ts">
import { DateInput, type DateInputDateValue } from '@ark-ui/vue/date-input';
import PickerValue from '../shared/picker/value.vue';
import SegmentedInputRoot from '../shared/segmented-input/root.vue';
import { computed } from 'vue';
import { IsoDateFormatter } from '../../components/date-input/formatter';
import { parseCalendarDate } from '../../components/date-input/value';
import type { DateRangeEndpointProps } from '../../components/date-range-picker/types';
const props = defineProps<DateRangeEndpointProps>();
const emit = defineEmits<{ /** Complete endpoint, independently of the other date. */ 'update:modelValue': [value: string | null] }>();
const dates = computed(() => { const date = parseCalendarDate(props.modelValue); return date ? [date] : []; });
const bindings = computed(() => ({
  ...(props.dateFormat === "iso" ? { formatter: new IsoDateFormatter() } : {}),
  ...(props.name ? { name: props.name } : {}), ...(props.form ? { form: props.form } : {}),
  ...(props.placeholderValue ? { placeholderValue: parseCalendarDate(props.placeholderValue)! } : {})
}));
/** @param next - Complete endpoint or an incomplete marker, independently of its sibling. */
function update(next: DateInputDateValue[]): void { if (!props.disabled && !props.readOnly) emit('update:modelValue', next[0]?.toString() ?? null); }
</script>
<template>
  <SegmentedInputRoot class="qk-date-range-picker__endpoint qk-date-range-picker__active-endpoint" :model-value="dates" v-bind="bindings" :disabled="disabled" :read-only="readOnly" :required="required" :invalid="invalid" granularity="day" @update:model-value="update">
    <DateInput.Label class="sr-only">{{ label }}</DateInput.Label>
    <DateInput.Control class="qk-date-range-picker__endpoint-control">
      <DateInput.Context v-slot="date"><PickerValue kind="date" :segments="date.getSegments()" :label="label" :endpoint="endpoint" :described-by="describedBy" :disabled="disabled" :read-only="readOnly" :required="required" :invalid="invalid" /></DateInput.Context>
    </DateInput.Control>
    <DateInput.HiddenInput :value="formValue ?? ''" />
  </SegmentedInputRoot>
</template>
