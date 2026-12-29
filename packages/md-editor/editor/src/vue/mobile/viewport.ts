import { trackMdDock } from "../../workspace/dock";
import { shallowRef, watch, type Ref } from "vue";
/** @param root - Explicit product container. @param dock - Actual bottom chrome. @param active - Only visible fixed chrome admits geometry work. @returns Shared CSS geometry, updated only on viewport/container events. */
export function useMobileViewport(root: Ref<HTMLElement | null>, dock: Ref<HTMLElement | null>, active: Ref<boolean>) {
  const style = shallowRef<Record<string, string>>({});
  watch([root, dock, active], ([element, bar, visible], _previous, cleanup) => {
    if (!visible || !element || !bar) return;
    const dispose = trackMdDock(element, bar, value => { style.value = value; });
    if (dispose) cleanup(dispose);
  }, { flush: "post" });
  return style;
}
