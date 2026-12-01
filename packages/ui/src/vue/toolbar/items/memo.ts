import type { QuireKitToolbarEntry } from "../../../components/toolbar/types";

/**
 * Whether an entry hands the host context to what it draws: custom renderers and popup bodies receive it in their
 * scope, while plain actions, toggles and separators draw from the entry alone.
 * @param entry - Configured entry.
 * @returns Whether the entry, or one of its group children, reads the context.
 */
export function entryReadsContext(entry: QuireKitToolbarEntry): boolean {
  if (entry.kind === "group") return (entry.children ?? []).some(entryReadsContext);
  return entry.kind !== undefined && entry.kind !== "action" && entry.kind !== "toggle" && entry.kind !== "separator";
}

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
