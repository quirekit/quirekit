import type { QuireContainerInputRecord, QuireContainerInputStore, QuireContainerInputWork } from "./types";

/** Wide containers remembered per cache; the least recently written record leaves first. */
const maxContainerInputRecords = 32;

/**
 * Creates the child-input record store of one block-shape cache.
 *
 * Records hold the previous collection's inputs strongly, so the store is
 * bounded and cleared together with the cache that owns it.
 *
 * @returns Empty store.
 */
export function createQuireContainerInputStore(): QuireContainerInputStore {
  const records = new Map<string, QuireContainerInputRecord>();
  const work: QuireContainerInputWork = { reused: 0, placed: 0, arrays: 0 };
  let placements = new WeakMap();
  return {
    get placements() { return placements; },
    work,
    read: (key) => records.get(key),
    write(key, record) {
      records.delete(key);
      if (records.size >= maxContainerInputRecords) records.delete(records.keys().next().value!);
      records.set(key, record);
    },
    clear() {
      records.clear();
      placements = new WeakMap();
      work.reused = 0;
      work.placed = 0;
      work.arrays = 0;
    }
  };
}
