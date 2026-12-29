import { onMounted, onScopeDispose, type ComputedRef } from "vue";
import { createStoragePickerSession, type StoragePickerSession, type StoragePickerProps, type StorageSelection } from "@quirekit/storage/workspace";
import { vueStorageBindings, type VueStorageFields } from "../state.js";

/**
 * @param props - Live picker inputs.
 * @param locale - Active language.
 * @param confirm - Host selection handler.
 * @param close - Host dismissal handler.
 * @returns Shared actions and the Vue refs consumed by the template.
 */
export function useStoragePicker(props: StoragePickerProps, locale: ComputedRef<string>, confirm: (selection: StorageSelection) => void, close: () => void) {
  const session = createStoragePickerSession(props, locale, confirm, close, vueStorageBindings);
  onMounted(() => { void session.start(); });
  onScopeDispose(session.dispose);
  return session as VueStorageFields<StoragePickerSession>;
}
