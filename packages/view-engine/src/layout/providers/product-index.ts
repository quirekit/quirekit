/**
 * Indexes entries by key, keeping the first entry for a repeated key so lookups
 * return what a front-to-back `find` would.
 *
 * @param entries - Entries in authority order.
 * @param keyOf - Key extractor.
 * @returns First entry per key.
 */
export function indexFirstQuireProviderProduct<Entry>(
  entries: readonly Entry[],
  keyOf: (entry: Entry) => string
): ReadonlyMap<string, Entry> {
  const index = new Map<string, Entry>();

  for (const entry of entries) {
    const key = keyOf(entry);
    if (!index.has(key)) index.set(key, entry);
  }

  return index;
}

/**
 * Creates the lookup key of one retained region occurrence.
 *
 * @param rootId - Owning root id.
 * @param regionId - Logical region id.
 * @param visualInstanceId - Repeated visual occurrence id, when present.
 * @returns Key distinguishing every root, region and occurrence combination.
 */
export function createQuireProviderRegionKey(
  rootId: string,
  regionId: string,
  visualInstanceId: string | undefined
): string {
  return JSON.stringify([rootId, regionId, visualInstanceId ?? null]);
}
