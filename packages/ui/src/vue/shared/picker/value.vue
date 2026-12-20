<script setup lang="ts">
import { DateInput, type UseDateInputReturn } from '@ark-ui/vue/date-input';
import { computed, inject } from 'vue';
import { segmentLabel } from '../../../components/picker/label';
import { useQuireKitMessages } from '../../locale-provider/context';
import { pickerFieldKey } from './context';
import type { PickerEndpoint } from './types';
const props = defineProps<{
  /** Segment family, selecting the matching field classes. */ readonly kind: 'date' | 'time' | 'date-time';
  /** Formatted fields and literals in the active language. */ readonly segments: ReturnType<UseDateInputReturn['value']['getSegments']>;
  /** Accessible field or endpoint name. */ readonly label: string;
  /** Range side represented by this value. */ readonly endpoint?: PickerEndpoint;
  /** Associated guidance or error text. */ readonly describedBy?: string | undefined;
  /** Prevent every interaction. */ readonly disabled?: boolean;
  /** Reading and focus without opening. */ readonly readOnly?: boolean;
  /** Required-field semantics. */ readonly required?: boolean;
  /** Validation state. */ readonly invalid?: boolean;
}>();
const text = useQuireKitMessages('picker');
const field = inject(pickerFieldKey, undefined);
const base = computed(() => props.kind === 'time' ? 'qk-time-input' : 'qk-date-input');
const expanded = computed(() => Boolean(field?.open.value && (!props.endpoint || field.endpoint.value === props.endpoint)));
/** @param segment - Rendered field or literal. @returns Width, separator and direction classes shared by both presentations. */
function classes(segment: { readonly type: string; readonly text: string }): unknown[] {
  const literal = segment.type === 'literal';
  return [`${base.value}__segment`, literal && `${base.value}__literal`,
    props.kind === 'date-time' && literal && segment.text === ' ' && 'qk-date-time-picker__space',
    props.kind === 'date-time' && segment.type === 'year' && 'qk-date-time-picker__year',
    segment.type === 'dayPeriod' && 'qk-time-input__period', /^[\u2066-\u2069]+$/.test(segment.text) && 'qk-time-input__direction-marker'];
}
</script>
<template>
  <button v-if="field && !field.editable.value" type="button" role="combobox" :class="[`${base}__segments`, 'qk-picker__value']" data-picker-value
    :data-endpoint="endpoint" :disabled="disabled" :aria-label="label" aria-haspopup="dialog" :aria-expanded="expanded"
    :aria-controls="expanded ? field.panelId.value : undefined" :aria-describedby="describedBy" :aria-required="required || undefined"
    :aria-readonly="readOnly || undefined" :aria-invalid="invalid || undefined">
    <span v-for="(segment, index) in segments" :key="index" :class="classes(segment)" :data-type="segment.type" :data-placeholder-shown="segment.isPlaceholder ? '' : undefined" :data-disabled="disabled ? '' : undefined">{{ segment.text }}</span>
  </button>
  <DateInput.SegmentGroup v-else :class="`${base}__segments`">
    <DateInput.Segment v-for="(segment, index) in segments" :key="index" :segment="segment" :class="classes(segment)" :aria-label="segmentLabel(label, segment.type, text)" :aria-describedby="describedBy" />
  </DateInput.SegmentGroup>
</template>
