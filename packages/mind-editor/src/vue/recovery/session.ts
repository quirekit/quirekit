import { computed, shallowRef } from "vue";
import { createMindEditorRecovery, mindRecoveryPending } from "../../recovery/workspace";
import type { MindMapRecoveryState } from "../../recovery/types";

/** @param report - Public popup failure sink. @param writable - Current host permission. @returns Reactive storage decisions. */
export function useMindEditorRecovery(report: (error: unknown) => void, writable: () => boolean) {
  const state = shallowRef<MindMapRecoveryState>({ status: "ready" }), restored = shallowRef<{ panel: "details" | "annotations" }>();
  const blocked = computed(() => mindRecoveryPending(state.value));
  const session = createMindEditorRecovery(report, writable, value => { state.value = value; }, panel => { restored.value = panel ? { panel } : undefined; });
  return { ...session, state, blocked, restored };
}
