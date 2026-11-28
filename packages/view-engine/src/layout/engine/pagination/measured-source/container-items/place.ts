import type { QuireMeasuredContainerItem } from "@quirekit/layout/pagination";

/**
 * Tests whether the measured items of one child can be moved when they are read.
 *
 * A movable child is a stable leaf: its items are the box itself or its text
 * lines, named after and grouped by the box id, and they carry neither notes
 * nor a page-leading band. Anything else keeps positions or ids this module
 * does not own, so the child is measured again instead of being moved.
 *
 * @param items - Box-local measured items of the child.
 * @param boxId - Id of the child box.
 * @returns Whether every item can be given another position and box id.
 */
export function areQuireMeasuredItemsMovable(items: readonly QuireMeasuredContainerItem[], boxId: string): boolean {
  const prefix = `${boxId}:`;
  for (const item of items) {
    if (item.notes !== undefined || item.pageLeadingBand !== undefined) return false;
    if (item.id !== boxId && !item.id.startsWith(prefix)) return false;
    if (item.group !== undefined && item.group !== boxId) return false;
    for (const source of item.sourceFragments ?? []) {
      // A text line names its box as its only owner.
      if (source.kind !== "textLine" || source.ownerId !== boxId) return false;
    }
  }
  return true;
}

/**
 * Generates one movable measured item at another position, flow position and box id.
 *
 * @param item - Item as it was measured.
 * @param positionDelta - Delta to add to its document positions.
 * @param flowDelta - Delta to add to its flow positions.
 * @param fromId - Box id the item was measured under.
 * @param toId - Box id the item belongs to now.
 * @returns The item at its current position.
 */
export function placeQuireMeasuredItem(
  item: QuireMeasuredContainerItem,
  positionDelta: number,
  flowDelta: number,
  fromId: string,
  toId: string
): QuireMeasuredContainerItem {
  const renamed = fromId !== toId;
  const sources = item.sourceFragments?.map((source) => ({
    ...source,
    ...(renamed ? { ownerId: toId } : {}),
    range: { from: source.range.from + positionDelta, to: source.range.to + positionDelta },
    flowTop: source.flowTop + flowDelta,
    flowBottom: source.flowBottom + flowDelta
  }));
  return {
    ...item,
    ...(renamed ? { id: `${toId}${item.id.slice(fromId.length)}` } : {}),
    ...(renamed && item.group !== undefined ? { group: toId } : {}),
    range: { from: item.range.from + positionDelta, to: item.range.to + positionDelta },
    ...(item.flowTop === undefined ? {} : { flowTop: item.flowTop + flowDelta }),
    ...(item.flowBottom === undefined ? {} : { flowBottom: item.flowBottom + flowDelta }),
    ...(sources === undefined ? {} : { sourceFragments: sources })
  };
}
