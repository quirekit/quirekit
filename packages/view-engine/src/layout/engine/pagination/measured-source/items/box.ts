import type { QuireLayoutBox } from "../../../types";
import type { QuireMeasuredContainerItem, QuireMeasuredItemList } from "@quirekit/layout/pagination";
import { groupQuireTextFragmentsIntoLines } from "@quirekit/layout/pagination";
import { readQuireLayoutBoxSpans, type QuireChildSpanList } from "../../../../spans";
import type { QuireMeasuredSourceCacheAdapter, QuireMeasuredSourceTextPrefixReuse } from "../adapter-types";
import { readQuireLayoutBoxChildren } from "../children";
import { buildQuireSpannedContainerItemRuns, createQuireSpannedItemList } from "../container-items";
import { extendQuireMeasuredItemListToContainerRange } from "../container-range";
import {
  appendQuireMeasuredBoxItems,
  extendQuireMeasuredItemsToContainerRange,
  readQuireMeasuredItemsFlowBottom
} from "../item-flow";
import { pushQuireTableRowMeasuredItems } from "./table-row";
import { pushQuireTextLineMeasuredItems } from "./text-line";
import type { QuireMeasuredSourceItemOptions, QuireMeasuredSourceItemSink } from "../types";

/**
 * Reads cached measured items for a box or builds and stores them.
 *
 * @param box - Layout box to expand into pagination items.
 * @param measuredSourceCache - Optional measured-source cache.
 * @returns Box-local measured items.
 */
export function readQuireMeasuredItemsForBox(
  box: QuireLayoutBox,
  measuredSourceCache: QuireMeasuredSourceCacheAdapter | undefined
): readonly QuireMeasuredContainerItem[] {
  const cached = measuredSourceCache?.get(box);

  if (cached !== undefined) {
    return cached;
  }

  const items = buildQuireMeasuredItemsForBox(
    box,
    measuredSourceCache?.getTextPrefix?.(box),
    measuredSourceCache
  );
  measuredSourceCache?.set(box, items);
  measuredSourceCache?.setTextBox?.(box, items);

  return items;
}

/**
 * Builds measured pagination items for one layout box.
 *
 * Items are box-local: the first item does not include the gap from the previous
 * sibling box. The container builder re-applies that external gap each pass so
 * cached items stay independent of neighboring boxes.
 *
 * @param box - Layout box to expand.
 * @param textPrefix - Optional reusable text-line prefix for this box.
 * @param measuredSourceCache - Optional cache used by recursive child boxes.
 * @returns Measured pagination items for the box.
 */
function buildQuireMeasuredItemsForBox(
  box: QuireLayoutBox,
  textPrefix?: QuireMeasuredSourceTextPrefixReuse | undefined,
  measuredSourceCache?: QuireMeasuredSourceCacheAdapter | undefined
): readonly QuireMeasuredContainerItem[] {
  const prefixItems = box.table ? [] : textPrefix?.items ?? [];
  const items: QuireMeasuredContainerItem[] = [];
  let previousBottom: number | null = null;

  for (let index = 0; index < prefixItems.length; index += 1) {
    items[index] = prefixItems[index]!;
  }
  previousBottom = readQuireMeasuredItemsFlowBottom(prefixItems, previousBottom);

  const pushItem: QuireMeasuredSourceItemSink = (
    id,
    range,
    top,
    bottom,
    itemOptions: QuireMeasuredSourceItemOptions = {}
  ) => {
    const gapBefore = previousBottom === null ? 0 : Math.max(0, top - previousBottom);
    items.push({
      id,
      range,
      flowTop: top,
      flowBottom: bottom,
      height: Math.max(0, bottom - top),
      canSplit: false,
      ...(gapBefore > 0 ? { gapBefore } : {}),
      // Preserve explicit false/zero metadata while leaving absent options absent.
      ...Object.fromEntries(Object.entries(itemOptions).filter(([, value]) => value !== undefined))
    });
    previousBottom = bottom;
  };

  if (box.table?.floating != null) {
    pushItem(
      box.id,
      box.range,
      box.rect.y,
      box.rect.y + Math.max(0, box.rect.height)
    );
    return items;
  }

  if (box.table && box.table.rows.length > 0) {
    pushQuireTableRowMeasuredItems({ box, pushItem });
    return items;
  }

  const lines = groupQuireTextFragmentsIntoLines(
    textPrefix?.suffixFragments ?? box.textFragments ?? []
  );

  if (lines.length > 0) {
    pushQuireTextLineMeasuredItems({ box, lines, prefixLineCount: prefixItems.length, pushItem });
    return items;
  }

  if (prefixItems.length > 0) {
    return items;
  }

  // A container whose child boxes are held as spans keeps the measured items
  // of its unchanged children; reading its child array would place them all.
  const spans = readQuireLayoutBoxSpans(box);
  if (spans !== undefined) {
    // Nested in another container, the items join that container's array.
    const list = readQuireSpannedBoxItemList(box, spans, measuredSourceCache);
    const all = new Array<QuireMeasuredContainerItem>(list.length);
    for (let index = 0; index < all.length; index += 1) all[index] = list.at(index)!;
    if (measuredSourceCache?.containerItems !== undefined) measuredSourceCache.containerItems.work.arrays += 1;
    return all;
  }

  const children = readQuireLayoutBoxChildren(box);
  if (children.length > 0) {
    for (const child of children) {
      previousBottom = appendQuireMeasuredBoxItems(
        items,
        readQuireMeasuredItemsForBox(child, measuredSourceCache),
        previousBottom
      );
    }

    return extendQuireMeasuredItemsToContainerRange(items, box.range);
  }

  pushItem(
    box.id,
    box.range,
    box.rect.y,
    box.rect.y + box.rect.height,
    {
      ...(box.pagination?.breakBefore === undefined
        ? {}
        : { breakBefore: box.pagination.breakBefore }),
      ...(box.pagination?.keepTogether === undefined
        ? {}
        : { keepTogether: box.pagination.keepTogether }),
      ...(box.pagination?.keepWithNext === undefined
        ? {}
        : { keepWithNext: box.pagination.keepWithNext })
    }
  );

  return items;
}

/**
 * Reads the measured items of a container whose child boxes are held as spans.
 *
 * @param box - Container box.
 * @param spans - Its child boxes.
 * @param measuredSourceCache - Optional cache keeping the items of unchanged children.
 * @returns Items by index, generated when they are read and extended to the container range.
 */
export function readQuireSpannedBoxItemList(
  box: QuireLayoutBox,
  spans: QuireChildSpanList<QuireLayoutBox>,
  measuredSourceCache: QuireMeasuredSourceCacheAdapter | undefined
): QuireMeasuredItemList {
  const store = measuredSourceCache?.containerItems;
  return extendQuireMeasuredItemListToContainerRange(createQuireSpannedItemList(buildQuireSpannedContainerItemRuns({
    id: box.id,
    boxes: spans,
    store,
    measureChild: (child) => readQuireMeasuredItemsForBox(child, measuredSourceCache),
    appendChild: appendQuireMeasuredBoxItems
  }), store?.work), box.range);
}
