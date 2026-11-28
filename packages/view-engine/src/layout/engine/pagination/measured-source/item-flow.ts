import type { QuireMeasuredContainerItem } from "@quirekit/layout/pagination";
import type { QuireLayoutBox } from "../../types";

/** Cached item after applying the sibling gap above it. */
interface QuireExternalMeasuredSourceGapCacheEntry {
  /** Combined gapBefore value stored on the adjusted item. */
  readonly gapBefore: number;
  /** Measured item carrying the external sibling gap. */
  readonly item: QuireMeasuredContainerItem;
}

/** Last external-gap adjustment keyed by the box-local first item identity. */
const externalMeasuredSourceGapStore =
  new WeakMap<QuireMeasuredContainerItem, QuireExternalMeasuredSourceGapCacheEntry>();

/**
 * Appends one box's measured items to the body container.
 *
 * Only the first item can receive an external sibling gap. The remaining
 * box-local items are already measured in flow order, so the caller only needs
 * the last defined flow bottom after the append.
 *
 * @param target - Mutable measured body item list.
 * @param boxItems - Box-local measured items to append.
 * @param previousBottom - Flow bottom before the box items are appended.
 * @returns Flow bottom after the appended items.
 */
export function appendQuireMeasuredBoxItems(
  target: QuireMeasuredContainerItem[],
  boxItems: readonly QuireMeasuredContainerItem[],
  previousBottom: number | null
): number | null {
  if (boxItems.length === 0) {
    return previousBottom;
  }

  const firstItem = applyQuireExternalMeasuredSourceGap(
    boxItems[0]!,
    previousBottom
  );
  const targetStartIndex = target.length;
  target[targetStartIndex] = firstItem;

  for (let index = 1; index < boxItems.length; index += 1) {
    target[targetStartIndex + index] = boxItems[index]!;
  }

  return readQuireMeasuredItemsFlowBottom(boxItems, previousBottom);
}

/**
 * Extends the first and last recursive child items to the owning container range.
 *
 * Child boxes start inside their parent node. Carrying the outer boundary on the
 * edge items keeps page ranges and continuation positions source-complete without
 * inventing a separate container pagination item.
 *
 * @param items - Recursive child measured items in source order.
 * @param range - Owning renderer-neutral container range.
 * @returns Items whose outer boundaries cover the complete container source.
 */
export function extendQuireMeasuredItemsToContainerRange(
  items: readonly QuireMeasuredContainerItem[],
  range: QuireLayoutBox["range"]
): readonly QuireMeasuredContainerItem[] {
  if (items.length === 0) {
    return items;
  }

  const result = [...items];
  const first = result[0]!;
  const lastIndex = result.length - 1;
  const last = result[lastIndex]!;

  if (first.range.from !== range.from) {
    result[0] = {
      ...first,
      range: { ...first.range, from: range.from }
    };
  }
  if (last.range.to !== range.to) {
    result[lastIndex] = {
      ...last,
      range: { ...last.range, to: range.to }
    };
  }

  return result;
}

/**
 * Applies the gap from the previous sibling box to the first item of a cached box.
 *
 * @param item - First measured item for the current box.
 * @param previousBottom - Flow bottom of the previously appended measured item.
 * @returns Original item when no external gap exists, otherwise a copy with gapBefore.
 */
function applyQuireExternalMeasuredSourceGap(
  item: QuireMeasuredContainerItem,
  previousBottom: number | null
): QuireMeasuredContainerItem {
  if (previousBottom === null || item.flowTop === undefined) {
    return item;
  }

  const gapBefore = Math.max(0, item.flowTop - previousBottom);

  if (gapBefore <= 0) {
    return item;
  }

  const combinedGapBefore = (item.gapBefore ?? 0) + gapBefore;
  if (item.gapBefore === combinedGapBefore) {
    return item;
  }

  const cached = externalMeasuredSourceGapStore.get(item);
  if (cached !== undefined && cached.gapBefore === combinedGapBefore) {
    return cached.item;
  }

  const adjusted = {
    ...item,
    gapBefore: combinedGapBefore
  };
  externalMeasuredSourceGapStore.set(item, {
    gapBefore: combinedGapBefore,
    item: adjusted
  });

  return adjusted;
}

/**
 * Reads the last defined flow bottom in a measured item run.
 *
 * @param items - Measured items that were just appended.
 * @param previousBottom - Previous flow bottom when no item carries one.
 * @returns Last defined flow bottom.
 */
export function readQuireMeasuredItemsFlowBottom(
  items: readonly QuireMeasuredContainerItem[],
  previousBottom: number | null
): number | null {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const flowBottom = items[index]?.flowBottom;
    if (flowBottom !== undefined) {
      return flowBottom;
    }
  }

  return previousBottom;
}
