import { computed, ref, shallowRef, type Ref } from "vue";
import type { StorageBindings, StorageReadValue } from "@quirekit/storage/workspace";

/** Only form values need property-level observation. Connections and documents keep their identity. */
export const vueStorageBindings: StorageBindings = {
  field: shallowRef,
  form: initial => ref(initial) as Ref<typeof initial>,
  derive: computed
};

/** Expose the refs made by vueStorageBindings for Vue template unwrapping. */
export type VueStorageFields<T> = {
  [K in keyof T]: T[K] extends StorageReadValue<infer V> ? Ref<V> : T[K];
};
