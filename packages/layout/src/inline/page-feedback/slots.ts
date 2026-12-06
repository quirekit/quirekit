import type { QuireTextLineSlot } from "@quirekit/renderer";

/**
 * Intersects two paragraph-local slot row lists.
 *
 * A row absent from one list keeps the full width, so each list's exclusions
 * apply only to the rows it covers.
 *
 * @param left - First slot rows.
 * @param right - Second slot rows.
 * @param width - Full row width standing in for a missing row.
 * @returns Rows holding only the space free in both lists.
 */
export function intersectQuireTextLineSlotRows(left: readonly (readonly QuireTextLineSlot[])[],
  right: readonly (readonly QuireTextLineSlot[])[], width: number): readonly (readonly QuireTextLineSlot[])[] {
  return Array.from({ length: Math.max(left.length, right.length) }, (_, index) => {
    const first = left[index] ?? [{ x: 0, width }], second = right[index] ?? [{ x: 0, width }];
    return first.flatMap(a => second.flatMap(b => {
      const x = Math.max(a.x, b.x), end = Math.min(a.x + a.width, b.x + b.width);
      return end > x ? [{ x, width: end - x }] : [];
    }));
  });
}

/**
 * Creates the exact geometry signature for a sequence of physical row slots.
 *
 * @param lineSlots - Ordered slots for every materialized visual row.
 * @returns Stable signature suitable for text-shape and retained-block caches.
 */
export function createQuireTextLineSlotSignature(lineSlots: readonly (readonly QuireTextLineSlot[])[]): string {
  return lineSlots.map(slots => slots.map(slot => `${slot.x}:${slot.width}`).join(",")).join(";");
}

/**
 * Merges paragraph slots of several feedback passes into slots free in every pass.
 *
 * @param passes - Paragraph slot rows of each pass, by paragraph position.
 * @returns Slot rows and their signature, by paragraph position.
 */
export function mergeQuireTextLineSlotPasses(passes: readonly ReadonlyMap<number, { readonly rows: readonly (readonly QuireTextLineSlot[])[] }>[]):
  Map<number, { readonly rows: readonly (readonly QuireTextLineSlot[])[]; readonly signature: string }> {
  const merged = new Map<number, { readonly rows: readonly (readonly QuireTextLineSlot[])[]; readonly signature: string }>();
  for (const [position, { rows }] of passes.flatMap(pass => [...pass])) {
    const next = intersectQuireTextLineSlotRows(merged.get(position)?.rows ?? [], rows, Infinity);
    merged.set(position, { rows: next, signature: createQuireTextLineSlotSignature(next) });
  }
  return merged;
}
