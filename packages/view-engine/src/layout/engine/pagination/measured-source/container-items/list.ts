import type { QuireMeasuredContainerItem, QuireMeasuredItemList } from "@quirekit/layout/pagination";
import { shiftQuireDocumentNodeIdIndex } from "../../../../../invalidation/identity";
import { placeQuireMeasuredItem } from "@quirekit/layout/pagination";
import { findQuireMeasuredItemRun } from "./runs";
import type { QuireMeasuredItemRun, QuireMeasuredItemRuns, QuireSpannedContainerItemWork } from "./types";

/**
 * Creates the item list of a spanned container.
 *
 * An item is generated when it is first read: unmoved items are the measured
 * objects, moved ones get the deltas of their run and the current id of their
 * box. The list keeps what it generated, so reading an item again returns the same object.
 *
 * @param list - Runs of the container.
 * @param work - Work counters of the owning cache, absent for a one-shot build.
 * @returns Items by index.
 */
export function createQuireSpannedItemList(
  list: QuireMeasuredItemRuns,
  work: QuireSpannedContainerItemWork | undefined
): QuireMeasuredItemList {
  const { runs, itemStarts } = list;
  const length = itemStarts[runs.length]!;
  // Pagination reads an item several times and reads items in order: generated
  // items are kept per run, and the run of the previous read usually holds the next one.
  const generated = new Array<QuireMeasuredContainerItem[] | undefined>(runs.length);
  let recent = 0;
  let recentRun: QuireMeasuredItemRun | undefined;
  let recentBoxIndex = -1;
  let recentBoxId = "";

  /**
   * @param run - Run holding the item.
   * @param index - Index of the item in the run's origin.
   * @returns The item at its current position.
   */
  const place = (run: QuireMeasuredItemRun, index: number): QuireMeasuredContainerItem => {
    const item = run.origin.items[index]!;
    if (run.positionDelta === 0 && run.flowDelta === 0 && run.indexDelta === 0) return item;
    const boxIndex = findQuireMeasuredItemRun(run.origin.offsets, index);
    const fromId = run.origin.boxIds[boxIndex]!;
    // Consecutive lines belong to the same box, whose current id is derived once.
    if (run.indexDelta !== 0 && (recentBoxIndex !== boxIndex || recentRun !== run)) {
      recentBoxId = shiftQuireDocumentNodeIdIndex(fromId, run.indexDelta);
      recentBoxIndex = boxIndex;
      recentRun = run;
    }
    if (work !== undefined) work.placed += 1;
    return placeQuireMeasuredItem(item, run.positionDelta, run.flowDelta, fromId, run.indexDelta === 0 ? fromId : recentBoxId);
  };
  return {
    length,
    at(index) {
      if (!(index >= 0 && index < length)) return undefined;
      if (index < itemStarts[recent]! || index >= itemStarts[recent + 1]!) recent = findQuireMeasuredItemRun(itemStarts, index);
      const offset = index - itemStarts[recent]!;
      const kept = generated[recent] ??= new Array<QuireMeasuredContainerItem>(itemStarts[recent + 1]! - itemStarts[recent]!);
      const run = runs[recent]!;
      return kept[offset] ??= place(run, run.origin.offsets[run.childStart]! + offset);
    }
  };
}
