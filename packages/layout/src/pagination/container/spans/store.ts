import type {
  QuireSpannedContainerItemRecord,
  QuireSpannedContainerItemStore,
  QuireSpannedContainerItemWork
} from "./types";

/** Spanned containers remembered per measured-source cache; the least recently written one leaves first. */
const maxSpannedContainerRecords = 32;

/**
 * Creates the store keeping each spanned container's measured items for the next frame.
 *
 * @returns Empty store.
 */
export function createQuireSpannedContainerItemStore<Box>(): QuireSpannedContainerItemStore<Box> {
  const records = new Map<string, QuireSpannedContainerItemRecord<Box>>();
  const work: QuireSpannedContainerItemWork = { kept: 0, measured: 0, placed: 0, arrays: 0 };
  return {
    work,
    read: (id) => records.get(id),
    write(id, record) {
      records.delete(id);
      if (records.size >= maxSpannedContainerRecords) records.delete(records.keys().next().value!);
      records.set(id, record);
    },
    clear() {
      records.clear();
      work.kept = 0;
      work.measured = 0;
      work.placed = 0;
      work.arrays = 0;
    }
  };
}
