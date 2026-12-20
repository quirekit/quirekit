<script setup lang="ts">
import { defaultControlSize } from "../../components/control";
import PickerControlAnchor from "../shared/picker/control-anchor.vue";
import { computed, nextTick, onMounted, onScopeDispose, ref, useId, watch } from "vue";
import type { QuireKitDateTimeRangePickerProps, QuireKitDateTimeRangeValue, DateTimeRangeEndpoint, DateTimeRangeRules } from "../../components/date-time-range-picker/types";
import { copyDateTimeRange, dateTimeRangeError } from "../../components/date-time-range-picker/value";
import DateTimeEndpoint from "./endpoint.vue";
import RangePanel from "./panel.vue";
import FieldAction from "../input/field-action.vue";
import { useQuireKitMessages } from "../locale-provider/context";
import { PickerRoot as QuirePopoverRoot, PickerAnchor as QuirePopoverAnchor, PickerTrigger as QuirePopoverTrigger, PickerContent as QuirePopoverContent } from "../shared/picker";
import { focusFieldSurface } from "../../components/input/surface";
const props = withDefaults(defineProps<QuireKitDateTimeRangePickerProps>(), {
  defaultValue: () => ({ start: null, end: null }), size: defaultControlSize, width: "640px", hourCycle: 24, granularity: "second", calendarDensity: "comfortable",
  hideLabel: false, clearable: true, disabled: false, readOnly: false, required: false, invalid: false,
  rangeLayout: "single", open: undefined, defaultOpen: false, presentation: "auto", editable: false, openOnFocus: true, hourStep: 1, minuteStep: 1, secondStep: 1
});
const emit = defineEmits<{ /** Direct edits, reset or one confirmed complete range. */ "update:modelValue": [value: QuireKitDateTimeRangeValue]; /** Requested visibility under host control. */ "update:open": [value: boolean] }>();
defineSlots<{ /** Optional decorative prefix within the shared field. */ leading?: () => unknown; /** Host shortcuts modify the pending range only. */ footer?: (props: { setRange: (range: QuireKitDateTimeRangeValue) => void }) => unknown }>();
const panelId = useId(), id = useId(), root = ref<HTMLElement>(), trigger = ref<HTMLElement>(), panel = ref<HTMLElement>();
const internal = ref(copyDateTimeRange(props.defaultValue, props.granularity)), internalOpen = ref(props.defaultOpen), version = ref(0);
const rangePanel = ref<InstanceType<typeof RangePanel>>();
const focusedEndpoint = ref<DateTimeRangeEndpoint>();
const value = computed(() => copyDateTimeRange(props.modelValue ?? internal.value, props.granularity));
const opened = computed(() => !props.disabled && !props.readOnly && (props.open ?? internalOpen.value));
const text = useQuireKitMessages("dateTimeRangePicker");
const pickerText = useQuireKitMessages("picker");
const rules = computed<DateTimeRangeRules>(() => ({ min: props.min, max: props.max, granularity: props.granularity, hourStep: props.hourStep, minuteStep: props.minuteStep, secondStep: props.secondStep, isDateUnavailable: props.isDateUnavailable, isDateTimeUnavailable: props.isDateTimeUnavailable, isRangeUnavailable: props.isRangeUnavailable }));
const validation = computed(() => dateTimeRangeError(value.value, rules.value, pickerText.value));
const invalidState = computed(() => props.invalid || Boolean(validation.value));
const message = computed(() => invalidState.value ? props.errorText || validation.value || props.description : props.description);
const endpoints = computed(() => [{ key: "start" as const, label: props.startLabel ?? text.value.startField(props.label) }, { key: "end" as const, label: props.endLabel ?? text.value.endField(props.label) }]);
const initialEndpoint = computed<DateTimeRangeEndpoint>(() => focusedEndpoint.value ?? (value.value.start && !value.value.end ? "end" : "start"));
const triggerLabel = computed(() => text.value.openPanel(props.label));
const bindings = computed(() => ({ ...(props.form ? { form: props.form } : {}), ...(props.placeholderValue ? { placeholderValue: props.placeholderValue } : {}), ...(message.value ? { describedBy: `${id}-message` } : {}) }));
/** @param endpoint - Side pressed in the field, or undefined for the surrounding area. */
function chooseEndpoint(endpoint: DateTimeRangeEndpoint | undefined): void { focusedEndpoint.value = endpoint; }
/** @param next - Requested panel state, respecting editing permissions. */
function setOpen(next: boolean): void { if (next && (props.disabled || props.readOnly)) return; internalOpen.value = next; emit("update:open", next); }
/** @param next - New range with independent endpoint identities. */
function update(next: QuireKitDateTimeRangeValue): void { if (props.modelValue === undefined) internal.value = copyDateTimeRange(next, props.granularity); emit("update:modelValue", copyDateTimeRange(next, props.granularity)); }
/** @param endpoint - Edited side. @param next - Complete time or a partial-draft marker. */
function edit(endpoint: DateTimeRangeEndpoint, next: string | null): void { if (!props.disabled && !props.readOnly) update({ ...value.value, [endpoint]: next }); }
/** @param next - Complete panel range, checked again against the latest host rules. */
function confirm(next: QuireKitDateTimeRangeValue): void { if (props.disabled || props.readOnly || !next.start || !next.end || dateTimeRangeError(next, rules.value, pickerText.value)) return; update(next); version.value += 1; setOpen(false); }
/** Clears committed endpoints and any uncommitted segment text, then restores the input focus. */
async function clear(): Promise<void> { update({ start: null, end: null }); version.value += 1; setOpen(false); await nextTick(); root.value?.querySelector<HTMLElement>('[role="spinbutton"], [data-picker-value]')?.focus(); }
/** @param element - The single resident trigger inside the end-row loop. */
function setTrigger(element: unknown): void { trigger.value = element instanceof HTMLElement ? element : undefined; }
/** @returns Selected endpoint tab as the initial keyboard navigation target. */
function initialFocus(): HTMLElement | null {
  // Two desktop editors share a panel; enter the one matching the chosen side.
  const side = panel.value?.querySelectorAll<HTMLElement>('.qk-picker__range-editors > section')[initialEndpoint.value === 'end' ? 1 : 0] ?? panel.value;
  return side?.querySelector<HTMLElement>('[data-view="day"][data-part="table-cell-trigger"][tabindex="0"], [role="listbox"], [role="tab"][aria-selected="true"]') ?? null;
}
/** @returns Stable resident opening action after dismissal. */
function finalFocus(): HTMLElement | null { return trigger.value?.querySelector("button") ?? null; }
watch(opened, open => {
  if (!open && !value.value.start && !value.value.end) focusedEndpoint.value = undefined;
});
watch([() => props.disabled, () => props.readOnly], ([disabled, readOnly]) => { if (disabled || readOnly) setOpen(false); });
let currentForm: HTMLFormElement | null = null;
/** @param event - Native reset observed only after cancellation is decided. */
function reset(event: Event): void { queueMicrotask(() => { if (event.defaultPrevented) return; update(props.defaultValue); version.value += 1; setOpen(false); focusedEndpoint.value = undefined; }); }
/** Binds one reset handler to the same form as both endpoint hidden inputs. */
function bindForm(): void { currentForm?.removeEventListener("reset", reset); currentForm = root.value?.querySelector("input")?.form ?? null; currentForm?.addEventListener("reset", reset); }
onMounted(bindForm);
watch(() => props.form, bindForm, { flush: "post" });
onScopeDispose(() => currentForm?.removeEventListener("reset", reset));
</script>
<template>
  <div ref="root" class="qk-date-input" :style="{ width: '100%', maxWidth: width }" role="group" :aria-label="label">
    <p :class="hideLabel ? 'sr-only' : 'qk-date-input__label qk-date-time-range-picker__label'">{{ label }}<span v-if="required" aria-hidden="true"> *</span></p>
    <QuirePopoverRoot :label="label" :disabled="disabled || readOnly" :presentation="presentation" :editable="editable" :open-on-focus="openOnFocus" :panel-id="panelId" :endpoint="initialEndpoint" :open="opened" :initial-focus-el="initialFocus" :final-focus-el="finalFocus" @update:open="setOpen" @update:endpoint="chooseEndpoint">
      <QuirePopoverAnchor>
        <PickerControlAnchor>
          <div :class="['qk-date-input__control', 'qk-date-time-range-picker__control', `qk-date-time-range-picker__control--${size}`]" :data-invalid="invalidState ? '' : undefined" :data-disabled="disabled ? '' : undefined" @mousedown="focusFieldSurface($event, '[role=spinbutton]')">
            <span v-if="$slots.leading" class="qk-date-input__adornment" aria-hidden="true"><slot name="leading" /></span>
            <span v-for="(endpoint, index) in endpoints" :key="`${endpoint.key}-${version}`" class="qk-date-time-range-picker__endpoint-row">
              <span v-if="index" class="qk-date-time-range-picker__separator" aria-hidden="true">→</span>
              <DateTimeEndpoint :endpoint="endpoint.key" :model-value="opened && rangePanel ? rangePanel.range[endpoint.key] : value[endpoint.key]" :form-value="value[endpoint.key]" :label="endpoint.label" :hour-cycle="hourCycle" :granularity="granularity" :disabled="disabled" :read-only="readOnly" :required="required" :invalid="invalidState" :data-active-endpoint="opened && initialEndpoint === endpoint.key ? '' : undefined" @pointerdown="editable && (focusedEndpoint = endpoint.key)" v-bind="{ ...bindings, ...(name ? { name: `${name}[${endpoint.key}]` } : {}) }" @focusin="editable && (focusedEndpoint = endpoint.key)" @update:model-value="edit(endpoint.key, $event)" />
              <span v-if="index" class="qk-date-time-range-picker__actions">
                <FieldAction v-if="clearable && !disabled && !readOnly" :label="text.clear" @pointerdown.prevent @click="clear" />
                <span :ref="setTrigger" class="qk-time-picker__trigger"><QuirePopoverTrigger :label="triggerLabel" icon="calendar" :disabled="disabled || readOnly" /></span>
              </span>
            </span>
          </div>
        </PickerControlAnchor>
      </QuirePopoverAnchor>
      <QuirePopoverContent :show-arrow="false" :aria-label="label" class="qk-time-picker__panel qk-date-time-picker__panel">
        <div v-if="opened" :id="panelId" ref="panel"><RangePanel ref="rangePanel" :range-layout="rangeLayout" @update:endpoint="focusedEndpoint = $event" :value="value" :rules="rules" :density="calendarDensity" v-bind="{ ...(placeholderValue ? { placeholderValue } : {}), ...(startOfWeek === undefined ? {} : { startOfWeek }) }" :hour-cycle="hourCycle" :label="label" :start-label="endpoints[0]!.label" :end-label="endpoints[1]!.label" :initial-endpoint="initialEndpoint" @confirm="confirm" @cancel="setOpen(false)"><template v-if="$slots.footer" #footer="slotProps"><slot name="footer" v-bind="slotProps" /></template></RangePanel></div>
      </QuirePopoverContent>
    </QuirePopoverRoot>
    <p v-if="message" :id="`${id}-message`" :class="['qk-date-input__message', invalidState && 'qk-date-input__message--invalid']">{{ message }}</p>
  </div>
</template>
