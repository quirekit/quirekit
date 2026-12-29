import { restoreDataRecordFocus } from "../../controls/records";
import { nextTick, watch } from "vue";
import type { DataOperation } from "@quirekit/data-view";

/** Keeps keyboard focus inside the record task after an acknowledged menu action.
 * @param owner - Surviving table footer or board root.
 * @param busy - Host acknowledgement state.
 * @returns Schedules focus after copying or deleting a record.
 */
export function useRecordActionFocus(owner: () => HTMLElement | null, busy: () => boolean) {
  let pending: string | null | undefined;
  /** Waits for canonical rendering and enabled controls, without stealing deliberate outside focus. */
  function restore(): void {
    void nextTick(() => {
      if (pending === undefined || busy()) return;
      restoreDataRecordFocus(owner(),pending);
      pending = undefined;
    });
  }
  watch(busy, waiting => { if (!waiting) restore(); });
  /** @param operations - Atomic record menu action. */
  return function request(operations: readonly DataOperation[]): void {
    const action = operations[0];
    if (action?.type !== "insert-record" && action?.type !== "delete-record") return;
    pending = action.type === "insert-record" ? action.record.id : null;
    restore();
  };
}
