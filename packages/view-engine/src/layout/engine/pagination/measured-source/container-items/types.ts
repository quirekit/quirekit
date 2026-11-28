import type { QuireMeasuredContainerItem } from "@quirekit/layout/pagination";
import type { QuireChildSpanList } from "../../../../spans";
import type { QuireLayoutBox } from "../../../types";

/** Measured items of consecutive children, as one frame measured them. */
export interface QuireMeasuredItemOrigin {
  /** Items of the children in flow order, in the document and flow positions of that frame. */
  readonly items: readonly QuireMeasuredContainerItem[];
  /** Index in `items` of each child's first item, followed by the item count. */
  readonly offsets: readonly number[];
  /** Id each child box had when it was measured; its items are named after it. */
  readonly boxIds: readonly string[];
  /** Whether every item can be given another position and box id when it is read. */
  readonly movable: boolean;
}

/** Consecutive children of a container whose items come from one origin. */
export interface QuireMeasuredItemRun {
  /** Items as they were measured. */
  readonly origin: QuireMeasuredItemOrigin;
  /** Index of the run's first child inside the origin. */
  readonly childStart: number;
  /** Number of children in the run. */
  readonly childCount: number;
  /** Current minus origin document position. */
  readonly positionDelta: number;
  /** Current minus origin flow position. */
  readonly flowDelta: number;
  /** Current minus origin index of the children in the container; box ids end in that index. */
  readonly indexDelta: number;
}

/** Runs of one container with the child and item index each run starts at. */
export interface QuireMeasuredItemRuns {
  /** Runs in child order. */
  readonly runs: readonly QuireMeasuredItemRun[];
  /** First child index of each run, followed by the child count. */
  readonly childStarts: readonly number[];
  /** First item index of each run, followed by the item count. */
  readonly itemStarts: readonly number[];
}

/** Measured items of one spanned container, kept for the next frame. */
export interface QuireSpannedContainerItemRecord {
  /** Child boxes the items were measured from. */
  readonly boxes: QuireChildSpanList<QuireLayoutBox>;
  /** Items of all children as runs, before the container range is applied. */
  readonly items: QuireMeasuredItemRuns;
}

/** Work counters of one spanned container item store. */
export interface QuireSpannedContainerItemWork {
  /** Children whose measured items were kept from the previous frame without placing their box. */
  kept: number;
  /** Children measured through their box. */
  measured: number;
  /** Kept items generated at a moved position or under another box id because they were read. */
  placed: number;
  /** Complete item arrays generated from runs. */
  arrays: number;
}

/** Bounded store of spanned container items owned by one measured-source cache. */
export interface QuireSpannedContainerItemStore {
  /** Cumulative work counters. */
  readonly work: QuireSpannedContainerItemWork;
  /**
   * @param id - Container box id.
   * @returns Items of the previous frame, or undefined.
   */
  read(id: string): QuireSpannedContainerItemRecord | undefined;
  /**
   * @param id - Container box id.
   * @param record - Items measured by the current frame.
   */
  write(id: string, record: QuireSpannedContainerItemRecord): void;
  /** Drops every record and resets the counters. */
  clear(): void;
}
