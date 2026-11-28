/**
 * Collects every asset a document references.
 * A reference is a record with exactly `kind: "asset"` and a string `assetId`;
 * external links and records with further keys are not references.
 *
 * @param document - Any JSON document.
 * @returns Referenced asset identities, unique and sorted.
 */
export function collectQuireMediaAssetIds(document: unknown): string[] {
  const ids = new Set<string>();
  visit(document, (reference) => { ids.add(reference.assetId); return reference; });
  return [...ids].sort();
}

/**
 * Rewrites asset references to new identities.
 *
 * @param document - Any JSON document.
 * @param identities - Old identity to new identity; unlisted references are kept.
 * @returns A copy with rewritten references; the input is not modified.
 */
export function remapQuireMediaAssetIds<T>(document: T, identities: ReadonlyMap<string, string>): T {
  return visit(document, reference => ({ kind: "asset", assetId: identities.get(reference.assetId) ?? reference.assetId })) as T;
}

/**
 * @param value - JSON value.
 * @param onReference - Receives each reference and returns its replacement.
 * @returns A structural copy with replacements applied.
 */
function visit(value: unknown, onReference: (reference: { kind: "asset"; assetId: string }) => unknown): unknown {
  if (Array.isArray(value)) return value.map(item => visit(item, onReference));
  if (value === null || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length === 2 && record.kind === "asset" && typeof record.assetId === "string") {
    return onReference(record as { kind: "asset"; assetId: string });
  }
  return Object.fromEntries(keys.map(key => [key, visit(record[key], onReference)]));
}
