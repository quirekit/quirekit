import { computed, shallowRef } from "vue";
import { createTaskRequestController } from "../../../../components/task/requests";
import type { TaskRequests } from "./request-types";

/** @param idPrefix - Unique task identity. @returns Reactive state backed by the shared cancellation controller. */
export function createTaskRequests(idPrefix: string): TaskRequests {
  const controller = createTaskRequestController(idPrefix);
  const state = shallowRef(controller.snapshot());
  controller.subscribe(() => { state.value = controller.snapshot(); });
  return {
    ...controller,
    sessionId: computed(() => state.value.sessionId),
    submitting: computed(() => state.value.submission !== null)
  };
}
