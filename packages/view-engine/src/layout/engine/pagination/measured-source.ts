import type { QuireLayoutBox } from "../types";
import type { QuireMeasuredContainer, QuireMeasuredContainerItem } from "@quirekit/layout/pagination";
import { createQuireListedMeasuredContainer } from "@quirekit/layout/pagination";
import type { QuireMeasuredSourceBodyBoxSpan, QuireMeasuredSourceCacheAdapter } from "./measured-source/adapter-types";
import { readQuireMeasuredItemsForBox, readQuireSpannedBoxItemList } from "./measured-source/items/box";
import { appendQuireMeasuredBoxItems } from "./measured-source/item-flow";
import { readQuireLayoutBoxSpans } from "../../spans";

export type {
  QuireMeasuredSourceBodyBoxSpan,
  QuireMeasuredSourceBodyPrefixReuse,
  QuireMeasuredSourceBodySuffixAppendRequest,
  QuireMeasuredSourceBodySuffixAppendResult,
  QuireMeasuredSourceBodySuffixReuse,
  QuireMeasuredSourceCacheAdapter,
  QuireMeasuredSourceTextPrefixReuse
} from "./measured-source/adapter-types";

/**
 * Builds a measured body container from top-level layout boxes.
 *
 * A text block expands into one indivisible item per visual line, so the page
 * driver splits paragraphs at line boundaries (never mid-line). Renderer-neutral
 * recursive containers expand through the same child measured items, so provider
 * containers paginate without a node-name branch. A non-text leaf remains one
 * indivisible item measured by its rectangle height. See
 * `docs/research/canvas-pagination-algorithm.md`.
 *
 * @param boxes - Top-level layout boxes in document order.
 * @param measuredSourceCache - Optional cache for box-local measured item expansion.
 * @param dirtyRange - Optional changed document range used for body-prefix reuse.
 * @returns Measured container feeding the single pagination routine.
 */
export function buildQuireBodyMeasuredContainer(
  boxes: readonly QuireLayoutBox[],
  measuredSourceCache?: QuireMeasuredSourceCacheAdapter | undefined,
  dirtyRange?: QuireLayoutBox["range"] | null | undefined
): QuireMeasuredContainer {
  // A body that is one container with spanned children hands out that
  // container's items as they are read; nothing is copied into a body array.
  const onlyBox = boxes.length === 1 ? boxes[0]! : undefined;
  const onlySpans = onlyBox === undefined ? undefined : readQuireLayoutBoxSpans(onlyBox);
  if (onlyBox !== undefined && onlySpans !== undefined) {
    const list = readQuireSpannedBoxItemList(onlyBox, onlySpans, measuredSourceCache);
    const store = measuredSourceCache?.containerItems;
    const listed = createQuireListedMeasuredContainer(
      { id: "body", range: { from: onlyBox.range.from, to: onlyBox.range.to } },
      list,
      store === undefined ? undefined : () => { store.work.arrays += 1; }
    );
    measuredSourceCache?.setBodyContainer?.(boxes, listed, [{ itemStart: 0, itemEnd: list.length }]);
    return listed;
  }

  let items: QuireMeasuredContainerItem[] = [];
  let spans: QuireMeasuredSourceBodyBoxSpan[] = [];
  // Flow bottom of the previous item, so each item's leading gap (block margin or
  // line leading) is preserved; the routine collapses it at a page break.
  let previousBottom: number | null = null;
  let boxIndex = 0;
  let suffixReuseAttempted = false;

  if (dirtyRange !== undefined && dirtyRange !== null) {
    const prefixReuse = measuredSourceCache?.getBodyPrefix?.(boxes, dirtyRange);
    if (prefixReuse !== undefined && prefixReuse.boxCount > 0) {
      items = prefixReuse.items.slice(0, prefixReuse.itemEnd);
      spans = prefixReuse.spans.slice(0, prefixReuse.boxCount);
      previousBottom = prefixReuse.previousBottom;
      boxIndex = prefixReuse.boxCount;
    }
  }

  for (; boxIndex < boxes.length; boxIndex += 1) {
    const box = boxes[boxIndex]!;
    const itemStart = items.length;
    const boxItems = readQuireMeasuredItemsForBox(box, measuredSourceCache);
    previousBottom = appendQuireMeasuredBoxItems(items, boxItems, previousBottom);
    spans[boxIndex] = {
      itemStart,
      itemEnd: items.length
    };

    if (
      !suffixReuseAttempted &&
      dirtyRange !== undefined &&
      dirtyRange !== null
    ) {
      const nextBoxIndex = boxIndex + 1;
      const nextBox = boxes[nextBoxIndex];
      if (nextBox !== undefined && nextBox.range.from >= dirtyRange.to) {
        suffixReuseAttempted = true;
        if (measuredSourceCache?.appendBodySuffix !== undefined) {
          const appendedSuffix = measuredSourceCache.appendBodySuffix({
            boxes,
            startBoxIndex: nextBoxIndex,
            previousBottom,
            items,
            spans,
            spanIndexOffset: nextBoxIndex
          });

          if (appendedSuffix !== undefined && appendedSuffix.boxCount > 0) {
            previousBottom = appendedSuffix.previousBottom;
            boxIndex = nextBoxIndex + appendedSuffix.boxCount - 1;
          }
        } else {
          const suffixReuse = measuredSourceCache?.getBodySuffix?.(
            boxes,
            nextBoxIndex,
            previousBottom
          );

          if (suffixReuse !== undefined && suffixReuse.boxCount > 0) {
            const itemOffset = items.length;
            for (let index = 0; index < suffixReuse.items.length; index += 1) {
              items[itemOffset + index] = suffixReuse.items[index]!;
            }
            for (let index = 0; index < suffixReuse.boxCount; index += 1) {
              const span = suffixReuse.spans[index]!;
              spans[nextBoxIndex + index] = {
                itemStart: itemOffset + span.itemStart,
                itemEnd: itemOffset + span.itemEnd
              };
            }
            previousBottom = suffixReuse.previousBottom;
            boxIndex = nextBoxIndex + suffixReuse.boxCount - 1;
          }
        }
      }
    }
  }

  const container = {
    id: "body",
    range: {
      from: boxes[0]?.range.from ?? 0,
      to: boxes[boxes.length - 1]?.range.to ?? 0
    },
    items
  };
  measuredSourceCache?.setBodyContainer?.(boxes, container, spans);

  return container;
}
