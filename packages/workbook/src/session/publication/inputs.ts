import { WorkbookError } from "../../model/error";
import type { createWorkbookStore } from "../../model/store";
import type { WorkbookCalculationSource } from "../../model/types";

/** @param store - Authoritative store retained during one calculation.
 * @param pause - Optional scheduling and validity check between input batches.
 * @param project - Optional private overlay, applied equally to synchronous and scheduled visits.
 * @returns Readers that expire together, including a pass suspended at a batch boundary. */
export function borrowCalculationInputs(store: ReturnType<typeof createWorkbookStore>, pause?: () => Promise<void>,
  project?: (sheetId: string, visit: Parameters<WorkbookCalculationSource["visitInputs"]>[1]) => Parameters<WorkbookCalculationSource["visitInputs"]>[1]) {
  let active: { store: typeof store; project: typeof project; pause: typeof pause } | undefined = { store, pause, project };

  /** @returns The single revision this adapter may still read. */
  function current() {
    if (!active) throw new WorkbookError("stale-revision", "Calculation inputs have expired.");
    return active;
  }

  const readers: Pick<WorkbookCalculationSource, "visitInputs" | "visitInputsInBatches"> = {
    /** @param sheetId - Worksheet in the candidate. @param visit - Synchronous input consumer. */
    visitInputs(sheetId, visit) {
      const state = current();
      state.store.visitInputs(sheetId, state.project?.(sheetId, visit) ?? visit);
    }
  };
  if (pause) {
    /** @param sheetId - Worksheet in the same candidate. @param visit - Synchronous input consumer.
     * @returns Completion after checking the lifetime on every resumption. */
    const visitInputsInBatches: NonNullable<WorkbookCalculationSource["visitInputsInBatches"]> = async (sheetId, visit) => {
      const state = current();
      await state.store.visitInputsInBatches(sheetId, state.project?.(sheetId, visit) ?? visit, async () => {
        await current().pause!();
        current();
      });
    };
    Object.assign(readers, { visitInputsInBatches });
  }
  return { readers,
    /** The adapter may retain its projection, never the store or temporary edits. */
    release() { active = undefined; }
  };
}
