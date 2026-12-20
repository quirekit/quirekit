import { watch, type Ref } from "vue";
import type { TextareaAutoResizeOptions } from "../../components/textarea/types";
import { observeTextareaSize } from "../../components/textarea/measure";

/**
 * Sizes a native textarea without collapsing the focused element to measure it.
 * @param root - Component wrapper containing the native field.
 * @param value - Current displayed text.
 * @param options - Reactive minimum/maximum height policy.
 * @param appearance - Reactive density/count state that changes text metrics.
 */
export function useTextareaAutoResize(
  root: Ref<HTMLElement | undefined>,
  value: () => string,
  options: () => TextareaAutoResizeOptions,
  appearance: () => unknown
): void {
  watch(root, (element, _, onCleanup) => {
    if (!element) return;
    const observation = observeTextareaSize(element, options);
    const stop = watch([value, options, appearance], observation.schedule, { flush: "post" });
    onCleanup(() => {
      stop();
      observation.release();
    });
  }, { flush: "post" });
}
