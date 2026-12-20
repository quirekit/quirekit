import { readonly, ref, watch, type Ref } from "vue";
import { observeNarrowLayout } from "../../../shared/geometry";

/**
 * Track available room independently of input modality. A hidden host retains its last layout.
 * @param host - Mounted control or workspace in its own document.
 * @param limit - Largest CSS width that uses compact controls.
 * @returns Whether the host needs the narrow presentation.
 */
export function useQuireNarrowLayout(host: Readonly<Ref<HTMLElement | null | undefined>>, limit = 720) {
  const narrow = ref(false);
  watch(host, (element, _, cleanup) => {
    if (element) cleanup(observeNarrowLayout(element, limit, value => { narrow.value = value; }));
  }, { immediate: true, flush: "post" });
  return readonly(narrow);
}
