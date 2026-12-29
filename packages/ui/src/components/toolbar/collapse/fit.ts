import { resolveQuireKitToolbarVisibleUnits } from "../collapse";
import { pinnedToolbarSlots, toolbarKeepOrder } from "./order";
import type { ToolbarCollapseSlot, ToolbarSlotBox, ToolbarSlotSize, ToolbarCollapseSpace } from "./types";

/**
 * Caches the size of every rendered control.
 *
 * The space before a control depends on its neighbour: a control whose own neighbour has left the row keeps the space
 * measured beside it, so the fit cannot alternate between two widths.
 *
 * @param sizes - Cache by control key.
 * @param slots - All controls in display order.
 * @param shown - Controls in the row, in display order.
 * @param boxes - Their inline edges in reading direction, in the same order.
 */
export function measureToolbarSlots(sizes: Map<string, ToolbarSlotSize>, slots: readonly ToolbarCollapseSlot[],
  shown: readonly ToolbarCollapseSlot[], boxes: readonly ToolbarSlotBox[]): void {
  if (shown.length !== boxes.length) return;
  const before = new Map(slots.map((slot, index) => [slot.key, slots[index - 1]?.key]));
  shown.forEach(({ key }, index) => {
    const { start, end } = boxes[index]!;
    // The first control excludes the alignment offset before the row starts.
    const lead = index ? start - boxes[index - 1]!.end : 0;
    const known = sizes.get(key);
    const natural = before.get(key) === shown[index - 1]?.key;
    sizes.set(key, { size: end - start, lead: natural || !known ? lead : known.lead });
  });
}

/**
 * Fits the row, letting controls marked `collapse: "first"` go before the others.
 * @param sizes - Measured controls.
 * @param slots - All controls in display order.
 * @param space - Room for the row and its "more" control.
 * @returns How many controls of the keep order stay, or undefined while one has not been measured.
 */
export function fitToolbarSlots(sizes: ReadonlyMap<string, ToolbarSlotSize>, slots: readonly ToolbarCollapseSlot[],
  { available, more, resident }: ToolbarCollapseSpace): number | undefined {
  if (slots.some(slot => !sizes.has(slot.key))) return undefined;
  const units = toolbarKeepOrder(slots).map(({ key, entry }) => {
    const { size, lead } = sizes.get(key)!;
    return { advance: size + lead, separator: entry.kind === "separator" };
  });
  return Math.max(pinnedToolbarSlots(slots),
    resolveQuireKitToolbarVisibleUnits(units, resident ? available - more : available, resident ? 0 : more));
}
