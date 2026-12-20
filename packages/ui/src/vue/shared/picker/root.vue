<script setup lang="ts">
import { Popover } from '@ark-ui/vue/popover';
import { computed, nextTick, provide, ref, watch } from 'vue';
import DrawerRoot from '../../drawer/root.vue';
import { useAdaptivePresentation } from '../task/presentation/use-adaptive-presentation';
import { pickerSurfaceKey } from './context';
import { pickerPositioning } from './positioning';
import type { PickerEndpoint, PickerSurfaceProps } from './types';
const props = withDefaults(defineProps<PickerSurfaceProps>(), { presentation: 'auto', editable: false, openOnFocus: true, disabled: false });
const emit = defineEmits<{ /** Requests the owning picker's visibility update. */ 'update:open': [open: boolean]; /** Side chosen in the field, or undefined to let the range decide. */ 'update:endpoint': [endpoint: PickerEndpoint | undefined] }>();
const anchor = ref<HTMLElement>();
const positioning = pickerPositioning(() => anchor.value);
const presentation = useAdaptivePresentation(anchor, () => props.presentation);
const bottom = computed(() => presentation.resolved.value === 'bottom');
// An enclosing dialog lets focus enter only the dialog surface its controls name, not a plain element inside it.
const surfaceId = computed(() => props.panelId && `${props.panelId}-surface`);
let ignoreFocusUntil = 0;
const fieldFocus = ref<HTMLElement>();
const opener = ref<PickerEndpoint>();
watch([() => props.open, presentation.ready], ([open], previous) => {
  if (open) presentation.open();
  else { presentation.close(); fieldFocus.value = undefined; if (previous?.[0]) ignoreFocusUntil = Date.now() + 200; }
}, { immediate: true, flush: 'sync' });
/** @param next - Visibility requested by one active physical shell. */
function change(next: boolean): void { if (!next || !props.disabled) emit('update:open', next); }
/** @param event - Real field activation; clear and trigger buttons keep their own behavior. */
function openField(event: Event): void {
  const target = event.target as HTMLElement | null;
  if (!props.editable) { if (event.type === 'click' && target) pressField(event, target); return; }
  if (target?.closest('button')) { ignoreFocusUntil = Date.now() + 200; return; }
  if (!props.openOnFocus || props.disabled || props.open || !target || (event.type === 'focusin' && Date.now() < ignoreFocusUntil)) return;
  if (!target.closest('[role="spinbutton"], [data-part="control"]')) return;
  presentation.resolveForEvent(event);
  if (bottom.value && event.type === 'pointerdown') event.preventDefault();
  fieldFocus.value = bottom.value ? undefined : target.closest<HTMLElement>('[role="spinbutton"]') ?? undefined;
  change(true);
}
/**
 * Opens, switches sides or closes from a press anywhere on a field without typing.
 * @param event - Pointer click, or the click a browser sends for Enter and Space.
 * @param target - Pressed element inside the resident field.
 */
function pressField(event: Event, target: HTMLElement): void {
  const value = target.closest<HTMLElement>('[data-picker-value]');
  if (target.closest('[data-part="label"]')) { values()[0]?.focus(); return; }
  if (props.disabled || (!value && target.closest('button')) || !target.closest('.qk-date-input__control, .qk-time-input__control')) return;
  const side = value?.dataset['endpoint'] as PickerEndpoint | undefined;
  if (!props.open) { openSide(event, side); return; }
  if (!side || side === props.endpoint) { change(false); return; }
  opener.value = side;
  emit('update:endpoint', side);
  void nextTick(() => props.initialFocusEl?.()?.focus({ preventScroll: true }));
}
/** @param event - Opening gesture. @param side - Chosen endpoint, when the gesture identifies one. */
function openSide(event: Event, side: PickerEndpoint | undefined): void {
  presentation.resolveForEvent(event);
  emit('update:endpoint', side);
  change(true);
  opener.value = side;
}
/** @param event - Down Arrow opens; editable segments reserve the plain key for changing their value. */
function openByKey(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' || (props.editable && !event.altKey)) return;
  const value = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-picker-value]');
  if (!props.editable && !value) return;
  event.preventDefault();
  if (props.open || props.disabled) return;
  if (props.editable) change(true);
  else openSide(event, value?.dataset['endpoint'] as PickerEndpoint | undefined);
}
/** @returns The resident opening targets of a field without typing. */
function values(): HTMLElement[] { return [...anchor.value?.querySelectorAll<HTMLElement>('[data-picker-value]') ?? []]; }
/** @param event - Dismissable-layer event; input segments are part of this picker. */
function guardOutside(event: CustomEvent<{ originalEvent: Event }>): void {
  const target = event.detail.originalEvent.target as Node | null;
  if (target && anchor.value?.contains(target)) event.preventDefault();
}
/** @returns The field for editing, or the explicit opening target in the panel. */
function initialFocus(): HTMLElement | null { return fieldFocus.value ?? props.initialFocusEl?.() ?? null; }
/** @returns The resident action after either shell dismisses. */
function finalFocus(): HTMLElement | null { return (props.editable ? undefined : values().find(value => value.dataset['endpoint'] === (opener.value ?? props.endpoint)) ?? values()[0]) ?? props.finalFocusEl?.() ?? null; }
provide(pickerSurfaceKey, { anchor, bottom, open: computed(() => props.open), openField, openByKey, editable: computed(() => props.editable),
  available: computed(() => !props.disabled), endpoint: computed(() => props.endpoint), panelId: computed(() => bottom.value ? props.panelId : surfaceId.value) });
</script>
<template>
  <!-- One presence provider owns the active shell; nesting the closed drawer would
       hide desktop Popover.Content through Ark's shared presence context. -->
  <DrawerRoot v-if="bottom" :open="open" side="bottom" :drag-enabled="false" :initial-focus-el="initialFocus" :final-focus-el="finalFocus"
    @update:open="change" @exit-complete="presentation.completeExit('bottom', presentation.epoch.value)">
    <slot />
  </DrawerRoot>
  <Popover.Root v-else v-bind="surfaceId ? { ids: { content: surfaceId } } : {}" portalled :open="open" :auto-focus="true" :initial-focus-el="initialFocus" :final-focus-el="finalFocus" :positioning="positioning"
    @interact-outside="guardOutside" @update:open="change" @exit-complete="presentation.completeExit('desktop', presentation.epoch.value)">
    <slot />
  </Popover.Root>
</template>
