import { computed, inject } from 'vue';
import type { InjectionKey } from 'vue';
import type { PickerFieldContext, PickerSurfaceContext } from './types';
/** Private owner shared by the field, physical shell and draft editors. */
export const pickerSurfaceKey: InjectionKey<PickerSurfaceContext> = Symbol('picker-surface');
/** Available only inside the anchor, so independent inputs in a panel footer keep accepting text. */
export const pickerFieldKey: InjectionKey<PickerFieldContext> = Symbol('picker-field');
/** @returns The current physical presentation, or desktop for standalone editors. */
export function usePickerBottom() { return inject(pickerSurfaceKey)?.bottom ?? computed(() => false); }
