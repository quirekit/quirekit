import type { QuireKitToolbarEntry } from "../../../components/toolbar/types";
import { entryReadsContext } from "../../../components/toolbar/items/context";

/**
 * What one top-level entry's rendering depends on, for `v-memo`: an entry the host kept by identity is not patched
 * again when other entries or a context it does not read change.
 * @param entry - Configured entry.
 * @param context - Host context.
 * @param shared - Values every entry depends on, such as renderers, slots and layout mode.
 * @returns Memo dependencies.
 */
export function entryMemo(entry: QuireKitToolbarEntry, context: unknown, shared: readonly unknown[]): unknown[] {
  return [entry, entryReadsContext(entry) ? context : undefined, ...shared];
}
