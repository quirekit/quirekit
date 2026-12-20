<script setup lang="ts">
import { defaultControlSize } from "../../components/control";
import PickerControlAnchor from "../shared/picker/control-anchor.vue";
import { computed, nextTick, onMounted, onScopeDispose, ref, useId, watch } from 'vue';
import type { QuireKitDateRangePickerProps, QuireKitDateRangeValue } from '../../components/date-range-picker/types';
import type { QuireKitCalendarValue } from '../../components/calendar/types';
import { calendarRange, copyDateRange, dateRangeError } from '../../components/date-range-picker/value';
import DateRangeEndpoint from './endpoint.vue';
import QuireCalendar from '../calendar/calendar.vue';
import FieldAction from '../input/field-action.vue';
import { useQuireKitMessages } from "../locale-provider/context";
import { PickerRoot as QuirePopoverRoot, PickerAnchor as QuirePopoverAnchor, PickerTrigger as QuirePopoverTrigger, PickerContent as QuirePopoverContent } from "../shared/picker";
import { focusFieldSurface } from "../../components/input/surface";
const props = withDefaults(defineProps<QuireKitDateRangePickerProps>(), {
  dateFormat: "iso", defaultValue: () => ({ start: null, end: null }), size: defaultControlSize, width: '360px',
  open: undefined, defaultOpen: false, presentation: "auto", editable: false, openOnFocus: true, calendarDensity: 'comfortable', numberOfMonths: 2,
  disabled: false, readOnly: false, required: false, invalid: false, clearable: true, hideLabel: false, allowNonContiguousRange: false
});
const emit = defineEmits<{
  /** Field edits and complete calendar selections share this value. */ 'update:modelValue': [value: QuireKitDateRangeValue];
  /** Requested popup visibility. */ 'update:open': [open: boolean];
}>();
defineSlots<{
  /** Optional prefix inside the range field. */ leading?: () => unknown;
  /** Host shortcuts use the same range validation before committing. */ footer?: (props: { selectRange: (value: QuireKitDateRangeValue) => void }) => unknown;
}>();
const panelId = useId(), id = useId();
const root = ref<HTMLElement>();
const trigger = ref<HTMLElement>();
const panel = ref<HTMLElement>();
const version = ref(0);
const internal = ref(copyDateRange(props.defaultValue));
const internalOpen = ref(props.defaultOpen);
const value = computed(() => copyDateRange(props.modelValue ?? internal.value));
const opened = computed(() => !props.disabled && !props.readOnly && (props.open ?? internalOpen.value));
const draft = ref<string[]>([]);
const requestedEndpoint = ref<'start' | 'end'>();
// A remounted calendar starts from the phase implied by its draft instead of the previous click.
const session = ref(0);
const shortcutError = ref('');
const text = useQuireKitMessages('dateRangePicker');
const pickerText = useQuireKitMessages('picker');
const calendarText = useQuireKitMessages('datePicker');
const triggerLabel = computed(() => calendarText.value.openCalendar(props.label));
const validation = computed(() => dateRangeError(value.value, props, pickerText.value));
const invalidState = computed(() => props.invalid || Boolean(validation.value));
const message = computed(() => invalidState.value ? props.errorText || validation.value || props.description : props.description);
const activeEndpoint = computed(() => draft.value.length === 1 ? 'end' as const : 'start' as const);
// A replaced start is visible while its end is pending, without reaching the form.
const displayed = computed(() => !props.editable && opened.value && draft.value.length === 1 && draft.value[0] !== value.value.start ? { start: draft.value[0]!, end: null } : value.value);
const endpoints = computed(() => [
  { key: 'start' as const, label: props.startLabel ?? text.value.startField(props.label) },
  { key: 'end' as const, label: props.endLabel ?? text.value.endField(props.label) }
]);
const endpointBindings = computed(() => ({ ...(props.form ? { form: props.form } : {}), ...(props.placeholderValue ? { placeholderValue: props.placeholderValue } : {}), ...(message.value ? { describedBy: `${id}-message` } : {}) }));
const calendarBindings = computed(() => ({
  ...(props.min ? { min: props.min } : {}), ...(props.max ? { max: props.max } : {}), ...(props.timeZone ? { timeZone: props.timeZone } : {}),
  ...(props.startOfWeek !== undefined ? { startOfWeek: props.startOfWeek } : {}), ...(props.isDateUnavailable ? { isDateUnavailable: props.isDateUnavailable } : {}),
  ...(value.value.start || value.value.end || props.placeholderValue ? { defaultFocusedValue: (requestedEndpoint.value === 'end' ? value.value.end : undefined) ?? value.value.start ?? value.value.end ?? props.placeholderValue! } : {})
}));
/** @param next - Requested popup visibility; opening starts a cancellable draft. */
function setOpen(next: boolean): void { if (next && (props.disabled || props.readOnly)) return; internalOpen.value = next; emit('update:open', next); }
/** Restarts the calendar at the requested side: a kept start waits for its end, while a new start replaces the pair. */
function resetDraft(): void {
  const range = calendarRange(value.value);
  draft.value = requestedEndpoint.value === 'end' ? (value.value.start ? [value.value.start] : []) : requestedEndpoint.value === 'start' && range.length < 2 ? [] : range;
  shortcutError.value = '';
}
/** @param endpoint - Side pressed in the field, or undefined for the surrounding area. */
function chooseEndpoint(endpoint: 'start' | 'end' | undefined): void { requestedEndpoint.value = endpoint; session.value += 1; resetDraft(); }
watch(opened, open => { if (!open) requestedEndpoint.value = undefined; resetDraft(); }, { immediate: true });
watch(() => props.modelValue, resetDraft);
watch([() => props.disabled, () => props.readOnly], ([disabled, readOnly]) => { if (disabled || readOnly) setOpen(false); });
/** @param next - New shared range, preserving each endpoint's editing intent. */
function update(next: QuireKitDateRangeValue): void { if (props.modelValue === undefined) internal.value = copyDateRange(next); emit('update:modelValue', copyDateRange(next)); }
/** @param key - Edited endpoint. @param next - Complete date or incomplete marker from Ark. */
function edit(key: 'start' | 'end', next: string | null): void { if (!props.disabled && !props.readOnly) update({ ...value.value, [key]: next }); }
/** @param next - Complete range selected by a calendar or host shortcut. */
function selectRange(next: QuireKitDateRangeValue): void {
  if (props.disabled || props.readOnly) return;
  shortcutError.value = dateRangeError(next, props, pickerText.value) || (!next.start || !next.end ? text.value.incomplete : '');
  if (shortcutError.value) return;
  update(next); version.value += 1; setOpen(false);
}
/** @param next - Ark range draft; only a complete pair commits to the field. */
function choose(next: QuireKitCalendarValue): void { if (!Array.isArray(next)) return; draft.value = [...next]; shortcutError.value = ''; if (next.length === 2) selectRange({ start: next[0]!, end: next[1]! }); }
/** Clears both committed dates and incomplete segment drafts without reducing the click target. */
async function clear(): Promise<void> { update({ start: null, end: null }); version.value += 1; setOpen(false); await nextTick(); root.value?.querySelector<HTMLElement>('[role="spinbutton"], [data-picker-value]')?.focus(); }
/** @returns Current date navigation target in the portalled panel. */
function initialFocus(): HTMLElement | null { return panel.value?.querySelector('[data-view="day"][data-part="table-cell-trigger"][tabindex="0"]') ?? null; }
/** @returns The resident opening action after popup dismissal. */
function finalFocus(): HTMLElement | null { return trigger.value?.querySelector('button') ?? null; }
let currentForm: HTMLFormElement | null = null;
/** @param event - Cancellable native reset; handled once for both endpoints. */
function reset(event: Event): void { queueMicrotask(() => { if (event.defaultPrevented) return; update(props.defaultValue); version.value += 1; setOpen(false); }); }
/** Associates range reset with the same native form as both serialized endpoints. */
function bindForm(): void { currentForm?.removeEventListener('reset', reset); currentForm = root.value?.querySelector('input')?.form ?? null; currentForm?.addEventListener('reset', reset); }
onMounted(bindForm);
watch(() => props.form, bindForm, { flush: 'post' });
onScopeDispose(() => currentForm?.removeEventListener('reset', reset));
</script>
<template>
  <div ref="root" class="qk-date-input" :style="{ width: '100%', maxWidth: width }" role="group" :aria-label="label">
    <p :class="hideLabel ? 'sr-only' : 'qk-date-input__label qk-date-range-picker__label'">{{ label }}<span v-if="required" aria-hidden="true"> *</span></p>
    <QuirePopoverRoot :label="label" :disabled="disabled || readOnly" :presentation="presentation" :editable="editable" :open-on-focus="openOnFocus" :panel-id="panelId" :endpoint="activeEndpoint" :open="opened" :initial-focus-el="initialFocus" :final-focus-el="finalFocus" @update:open="setOpen" @update:endpoint="chooseEndpoint">
      <QuirePopoverAnchor>
        <PickerControlAnchor>
          <div :class="['qk-date-input__control', 'qk-date-range-picker__control', `qk-date-range-picker__control--${size}`]" :data-invalid="invalidState ? '' : undefined" :data-disabled="disabled ? '' : undefined" @mousedown="focusFieldSurface($event, '[role=spinbutton]')">
            <span v-if="$slots.leading" class="qk-date-input__adornment" aria-hidden="true"><slot name="leading" /></span>
            <template v-for="(endpoint, index) in endpoints" :key="`${endpoint.key}-${version}`">
              <span v-if="index" class="qk-date-range-picker__separator" aria-hidden="true">→</span>
              <DateRangeEndpoint :endpoint="endpoint.key" :model-value="displayed[endpoint.key]" :form-value="value[endpoint.key]" :data-active-endpoint="opened && !editable && activeEndpoint === endpoint.key ? '' : undefined" :label="endpoint.label" :date-format="dateFormat" :disabled="disabled" :read-only="readOnly" :required="required" :invalid="invalidState" v-bind="{ ...endpointBindings, ...(name ? { name: `${name}[${endpoint.key}]` } : {}) }" @update:model-value="edit(endpoint.key, $event)" />
            </template>
            <span class="qk-date-range-picker__actions">
              <FieldAction v-if="clearable && !disabled && !readOnly" :label="text.clear" @pointerdown.prevent @click="clear" />
              <span ref="trigger" class="qk-date-picker__trigger"><QuirePopoverTrigger :label="triggerLabel" icon="calendar" :disabled="disabled || readOnly" /></span>
            </span>
          </div>
        </PickerControlAnchor>
      </QuirePopoverAnchor>
      <QuirePopoverContent v-slot="{ bottom }" :show-arrow="false" :aria-label="label" :class="['qk-date-range-picker__panel', `qk-date-picker__panel--${calendarDensity}`]" :style="{ '--qk-calendar-month-count': numberOfMonths }">
        <div v-if="opened" :id="panelId" ref="panel">
          <QuireCalendar :key="session" :label="label" selection-mode="range" :model-value="draft" :density="calendarDensity" :number-of-months="bottom ? 1 : numberOfMonths" :allow-non-contiguous-range="allowNonContiguousRange" v-bind="calendarBindings" @update:model-value="choose">
            <template v-if="shortcutError || draft.length < 2 || $slots.footer" #footer>
              <p v-if="shortcutError || draft.length < 2" class="qk-date-range-picker__status" role="status">{{ shortcutError || (draft.length === 1 ? text.chooseEnd : text.chooseBoth) }}</p>
              <slot name="footer" :select-range="selectRange" />
            </template>
          </QuireCalendar>
        </div>
      </QuirePopoverContent>
    </QuirePopoverRoot>
    <p v-if="message" :id="`${id}-message`" :class="['qk-date-input__message', invalidState && 'qk-date-input__message--invalid']">{{ message }}</p>
  </div>
</template>
