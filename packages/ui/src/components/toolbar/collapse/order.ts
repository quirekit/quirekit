import type { ToolbarCollapseSlot } from "./types";

/** @param slot - Control of the row. @returns 0 for one that never leaves, 1 by position, 2 for one that leaves first. */
function rank({ entry, group }: ToolbarCollapseSlot): number {
  const collapse = entry.collapse ?? group?.collapse;
  return collapse === "never" ? 0 : collapse === "first" ? 2 : 1;
}

/**
 * Orders controls from the last to leave a narrowing row to the first.
 *
 * Any leading part of the result is a valid row, so a fit is still one number. Controls of the same rank leave from
 * the end of the row. A separator is kept as long as one control between it and the next separator is.
 *
 * @param slots - Controls in display order.
 * @returns The same controls in keep order.
 */
export function toolbarKeepOrder(slots: readonly ToolbarCollapseSlot[]): readonly ToolbarCollapseSlot[] {
  const separators = new Map<ToolbarCollapseSlot, ToolbarCollapseSlot>();
  let separator: ToolbarCollapseSlot | undefined;
  const controls = slots.filter(slot => {
    if (slot.entry.kind === "separator") separator = slot;
    else if (separator) separators.set(slot, separator);
    return slot.entry.kind !== "separator";
  }).sort((a, b) => rank(a) - rank(b));
  const order = new Set<ToolbarCollapseSlot>();
  for (const control of controls) {
    const leading = separators.get(control);
    if (leading) order.add(leading);
    order.add(control);
  }
  // Separators without a control of their own only show in a row that fits completely.
  for (const slot of slots) order.add(slot);
  return [...order];
}

/**
 * @param slots - Controls in display order.
 * @returns How many controls of the keep order stay in the row however narrow it gets.
 */
export function pinnedToolbarSlots(slots: readonly ToolbarCollapseSlot[]): number {
  const order = toolbarKeepOrder(slots);
  let count = order.length;
  while (count > 0 && (order[count - 1]!.entry.kind === "separator" || rank(order[count - 1]!) !== 0)) count -= 1;
  return count;
}
