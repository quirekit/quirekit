import { validateDataViewBindings, type DataSourceProvider, type DataViewEmbed } from "@quirekit/data-view";

/**
 * @param value - Embed whose field bindings must match the server revision.
 * @param provider - Host owner of external source access.
 * @param signal - Lifetime of this document and provider, independent of the UI locale.
 * @returns One complete, validated data set, or null when the provider lacks consistent snapshots.
 */
export async function readDataViewSnapshot(value: DataViewEmbed, provider: DataSourceProvider, signal: AbortSignal) {
  signal.throwIfAborted();
  if (value.source.kind === "inline") return value.source.dataset;
  const session = await provider.open(value.source, signal);
  try {
    signal.throwIfAborted();
    const info = await session.describe(signal);
    signal.throwIfAborted();
    if (!info.capabilities.read || !info.capabilities.consistentSnapshot || !session.snapshot) return null;
    const snapshot = await session.snapshot(info.revision, signal);
    signal.throwIfAborted();
    validateDataViewBindings(value, snapshot);
    return snapshot;
  } finally {
    session.dispose();
  }
}
