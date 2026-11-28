import type { QuireWideFlowRecord, QuireWideFlowStore, QuireWideFlowWork } from "./types";

/** Wide containers remembered per retained graph; the least recently written one leaves first. */
const maxWideFlowRecords = 32;

/**
 * Creates the wide container layout store of one retained graph.
 *
 * @returns Empty store.
 */
export function createQuireWideFlowStore(): QuireWideFlowStore {
  const records = new Map<string, QuireWideFlowRecord>();
  const work: QuireWideFlowWork = { reused: 0, placed: 0, arrays: 0 };
  return {
    placements: new WeakMap(),
    work,
    read: (id) => records.get(id),
    write(id, record) {
      records.delete(id);
      if (records.size >= maxWideFlowRecords) records.delete(records.keys().next().value!);
      records.set(id, record);
    }
  };
}
