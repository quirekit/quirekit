import type { QuireKitToolbarEntry } from "../types";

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
