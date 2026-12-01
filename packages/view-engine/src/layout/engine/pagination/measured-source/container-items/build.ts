import type { QuireMeasuredContainerItem } from "@quirekit/layout/pagination";
import { matchQuireChildSpans, type QuireChildSpanList } from "../../../../spans";
import type { QuireLayoutBox } from "../../../types";
import { areQuireMeasuredItemsMovable } from "@quirekit/layout/pagination";
import {
  appendQuireMeasuredItemRun,
  createQuireMeasuredItemRuns,
  readQuireMeasuredFlowBottomBefore,
  visitQuireMeasuredItemRuns
} from "./runs";
import type { QuireMeasuredItemRun, QuireMeasuredItemRuns, QuireSpannedContainerItemStore } from "./types";

/** Items of consecutive children being measured in this frame. */
interface PendingOrigin {
  /** Measured items appended so far. */
  readonly items: QuireMeasuredContainerItem[];
  /** First item index of each measured child, followed by the item count. */
  readonly offsets: number[];
  /** Box id of each measured child. */
  readonly boxIds: string[];
  /** Whether the children measured so far are movable. */
  readonly movable: boolean;
}

/**
 * Builds the measured items of a container whose child boxes are held as spans.
 *
 * Children that are the same stable origin boxes as in the previous frame keep
 * their measured items: the runs that held them are taken over with the
 * deltas of the range added, without visiting a child or an item. Their boxes
 * are never placed. Every other child is measured through its box, exactly as
 * in a plain container, and consecutive measured children form one new run.
 *
 * @param options - Container identity, its child boxes and the ordinary per-child measurement.
 * @returns Runs of all children in source order, before the container range is applied.
 */
export function buildQuireSpannedContainerItemRuns(options: {
  /** Container box id. */
  readonly id: string;
  /** Child boxes of the container. */
  readonly boxes: QuireChildSpanList<QuireLayoutBox>;
  /** Items kept from the previous frame; absent without a measured-source cache. */
  readonly store: QuireSpannedContainerItemStore | undefined;
  /** Measures one child box into box-local items. */
  readonly measureChild: (box: QuireLayoutBox) => readonly QuireMeasuredContainerItem[];
  /** Appends box-local items after applying the gap to the previous sibling; returns the new flow bottom. */
  readonly appendChild: (
    target: QuireMeasuredContainerItem[],
    items: readonly QuireMeasuredContainerItem[],
    previousBottom: number | null
  ) => number | null;
}): QuireMeasuredItemRuns {
  const { boxes, store } = options;
  const record = store?.read(options.id);
  const matches = record === undefined ? [] : matchQuireChildSpans(boxes, record.boxes);
  const count = boxes.length;
  const runs: QuireMeasuredItemRun[] = [];
  let pending: PendingOrigin | undefined;
  let previousBottom: number | null = null;
  let match = 0;
  let kept = 0;
  let measured = 0;

  /** Turns the children measured since the last kept range into one run. */
  const flush = (): void => {
    if (pending === undefined) return;
    appendQuireMeasuredItemRun(runs, {
      origin: pending, childStart: 0, childCount: pending.boxIds.length, positionDelta: 0, flowDelta: 0, indexDelta: 0
    });
    pending = undefined;
  };

  for (let index = 0; index < count;) {
    while (match < matches.length && matches[match]!.end <= index) match += 1;
    const range = matches[match];
    const indexDelta = range === undefined ? 0 : range.start - range.previousStart;
    // The first item of a child carries the gap to the previous sibling, so a
    // range is kept only when the flow reaches it at the bottom it had before.
    if (record !== undefined && range !== undefined && range.start <= index
      && shiftBottom(readQuireMeasuredFlowBottomBefore(record.items, index - indexDelta), range.flowDelta) === previousBottom) {
      const first = index;
      visitQuireMeasuredItemRuns(record.items, index - indexDelta, range.end - indexDelta, (run, offset, children) => {
        const moved: QuireMeasuredItemRun = {
          origin: run.origin,
          childStart: run.childStart + offset,
          childCount: children,
          positionDelta: run.positionDelta + range.positionDelta,
          flowDelta: run.flowDelta + range.flowDelta,
          indexDelta: run.indexDelta + indexDelta
        };
        // Items that cannot be moved stay only where they were measured.
        if (!run.origin.movable && (moved.positionDelta !== 0 || moved.flowDelta !== 0 || moved.indexDelta !== 0)) return false;
        flush();
        appendQuireMeasuredItemRun(runs, moved);
        index += children;
        return true;
      });
      if (index > first) {
        kept += index - first;
        // The bottom the previous frame had reached behind the kept children, in current flow positions.
        previousBottom = shiftBottom(readQuireMeasuredFlowBottomBefore(record.items, index - indexDelta), range.flowDelta);
        continue;
      }
    }
    const box = boxes.at(index);
    const items = options.measureChild(box);
    const movable = areQuireMeasuredItemsMovable(items, box.id);
    if (pending !== undefined && pending.movable !== movable) flush();
    pending ??= { items: [], offsets: [0], boxIds: [], movable };
    previousBottom = options.appendChild(pending.items, items, previousBottom);
    pending.offsets.push(pending.items.length);
    pending.boxIds.push(box.id);
    measured += 1;
    index += 1;
  }
  flush();
  const list = createQuireMeasuredItemRuns(runs);
  if (store !== undefined) {
    store.work.kept += kept;
    store.work.measured += measured;
    store.write(options.id, { boxes, items: list });
  }
  return list;
}

/**
 * @param bottom - Flow bottom of the previous frame, or null at the start.
 * @param flowDelta - Flow-position delta of the range that follows it.
 * @returns The same bottom in current flow coordinates.
 */
function shiftBottom(bottom: number | null, flowDelta: number): number | null {
  return bottom === null ? null : bottom + flowDelta;
}
