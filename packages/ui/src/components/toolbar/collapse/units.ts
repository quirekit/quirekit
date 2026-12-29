import { controlEntryKey } from "../../control/entry-key";
import type { QuireKitToolbarEntry } from "../types";
import { toolbarKeepOrder } from "./order";
import type { ToolbarCollapseSlot, ToolbarCollapseSplit } from "./types";

/**
 * Lists collapsible controls in display order; groups contribute their visible children.
 * @param items - Configured top-level entries.
 * @returns Controls with stable measurement keys.
 */
export function listToolbarCollapseSlots(items: readonly QuireKitToolbarEntry[]): readonly ToolbarCollapseSlot[] {
  const slots: ToolbarCollapseSlot[] = [];
  let index = 0;
  for (const entry of items) {
    if (entry.hidden) continue;
    const key = controlEntryKey(entry, index++);
    if (entry.kind !== "group") {
      slots.push({ key, entry });
      continue;
    }
    let childIndex = 0;
    for (const child of entry.children ?? []) {
      if (!child.hidden) slots.push({ key: toolbarCollapseKey(entry, child, childIndex++), entry: child, group: entry });
    }
  }
  return slots;
}

/**
 * @param group - Owning top-level group.
 * @param child - Grouped control.
 * @param childIndex - Position among visible children, used for separators.
 * @returns Measurement key shared by the template and the layout.
 */
export function toolbarCollapseKey(group: QuireKitToolbarEntry, child: QuireKitToolbarEntry, childIndex = 0): string {
  return `${controlEntryKey(group, 0)}/${controlEntryKey(child, childIndex)}`;
}

/**
 * Rebuilds row and panel entries once the row keeps `count` controls.
 * @param slots - Controls in display order.
 * @param count - Number of controls kept, counted in keep order.
 * @returns Row entries and panel entries in display order, each regrouped under their original groups.
 */
export function splitToolbarCollapseSlots(slots: readonly ToolbarCollapseSlot[], count: number): ToolbarCollapseSplit {
  const kept = new Set(toolbarKeepOrder(slots).slice(0, count));
  const shown = divide(slots, slot => kept.has(slot));
  return { shown, visible: regroup(shown), collapsed: regroup(divide(slots, slot => !kept.has(slot))) };
}

/** @param slots - Controls in display order. @param belongs - Side of the split. @returns Its controls, with separators only between them. */
function divide(slots: readonly ToolbarCollapseSlot[], belongs: (slot: ToolbarCollapseSlot) => boolean): readonly ToolbarCollapseSlot[] {
  const side: ToolbarCollapseSlot[] = [];
  let separator: ToolbarCollapseSlot | undefined;
  for (const slot of slots) {
    if (slot.entry.kind === "separator") { separator = slot; continue; }
    if (!belongs(slot)) continue;
    if (separator && side.length) side.push(separator);
    separator = undefined;
    side.push(slot);
  }
  return side;
}

/**
 * @param slots - Consecutive controls.
 * @returns Top-level entries with consecutive grouped controls folded back into their group.
 */
function regroup(slots: readonly ToolbarCollapseSlot[]): QuireKitToolbarEntry[] {
  const entries: QuireKitToolbarEntry[] = [];
  for (const slot of slots) {
    const last = entries.at(-1);
    if (slot.group === undefined) entries.push(slot.entry);
    else if (last !== undefined && last.value === slot.group.value && last.kind === "group") {
      entries[entries.length - 1] = { ...last, children: [...(last.children ?? []), slot.entry] };
    } else {
      entries.push({ ...slot.group, children: [slot.entry] });
    }
  }
  return entries;
}
