import { computed, onBeforeUnmount, ref, watch, type ComputedRef } from "vue";
import { chatWorkTime } from "../../transcript/process/summary";
import type { TimedWork } from "../../transcript/process/types";

/**
 * Shows how long work took, counting up once a second only while it runs.
 * @param work - Current start, end and state.
 * @param locale - Product language.
 * @returns Readable time, empty when unknown.
 */
export function useElapsed(work: () => TimedWork, locale: () => "zh-CN" | "en"): ComputedRef<string> {
  const now = ref(Date.now());
  let timer: ReturnType<typeof setInterval> | undefined;
  /** Ends the running clock. */
  const stop = () => { clearInterval(timer); timer = undefined; };
  watch(() => work().running, running => {
    stop();
    if (!running) return;
    now.value = Date.now();
    timer = setInterval(() => { now.value = Date.now(); }, 1_000);
  }, { immediate: true });
  onBeforeUnmount(stop);
  return computed(() => chatWorkTime(work(), locale(), now.value));
}
