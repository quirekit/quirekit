import type { QuireKitToolbarEntry } from "../types";
import type { ToolbarMorePartition } from "./types";

/**
 * Separates the entries of the row from those that always sit in "more".
 * @param items - Configured top-level entries.
 * @returns Both lists in display order, without separators left at an edge or doubled.
 */
export function partitionToolbarMore(items: readonly QuireKitToolbarEntry[]): ToolbarMorePartition {
  const fixed = items.filter(item => item.collapse === "always" && !item.hidden);
  return { row: fixed.length ? trim(items.filter(item => item.collapse !== "always")) : items, fixed };
}

/** @param entries - Entries whose neighbours may have moved. @returns Entries with separators only between controls. */
function trim(entries: readonly QuireKitToolbarEntry[]): QuireKitToolbarEntry[] {
  const kept = entries.filter((entry, index) => entry.kind !== "separator" || index > 0 && entries[index - 1]!.kind !== "separator");
  while (kept.at(-1)?.kind === "separator") kept.pop();
  return kept;
}

/**
 * Lists "more" from the top: what the width pushed out of the row, then the entries that live there.
 * @param collapsed - Entries moved out of the row.
 * @param fixed - Entries that always sit in "more".
 * @returns Controls for one menu; groups from the row lose their heading, which only the row's layout needed.
 */
export function toolbarMoreEntries(collapsed: readonly QuireKitToolbarEntry[], fixed: readonly QuireKitToolbarEntry[]): readonly QuireKitToolbarEntry[] {
  if (!collapsed.length) return fixed;
  const moved = collapsed.map(entry => entry.kind === "group" ? { ...entry, label: "" } : entry);
  return fixed.length ? [...moved, { value: "more-separator", label: "", kind: "separator" }, ...fixed] : moved;
}
