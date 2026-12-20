import type { QuireChildSpanList, QuireChildSpanPlacement, QuireChildSpanWork } from "@quirekit/layout/block-flow";
import type { QuireBlockLayoutInput } from "../block-types";
import type { QuireLayoutBox } from "../types";

/** Flow geometry one wide container was laid out under. */
export interface QuireWideFlowGeometry {
  /** Horizontal origin of the container. */
  readonly x: number;
  /** Vertical origin of the container. */
  readonly y: number;
  /** Inline size available to every child. */
  readonly width: number;
  /** Default extent of unmeasured leaves. */
  readonly blockHeight: number;
  /** Gap between sibling blocks. */
  readonly blockGap: number;
  /** Parent fragment extent, when bounded. */
  readonly fragmentBlockSize?: number | undefined;
}

/** Last layout of one wide container, kept for the next frame. */
export interface QuireWideFlowRecord {
  /** Geometry the boxes were placed under. */
  readonly geometry: QuireWideFlowGeometry;
  /** Child inputs the boxes were produced from. */
  readonly inputs: QuireChildSpanList<QuireBlockLayoutInput>;
  /** Final child boxes, one per input, at the positions of `inputs`. */
  readonly boxes: QuireChildSpanList<QuireLayoutBox>;
}

/** Work counters of one wide flow store. */
export interface QuireWideFlowWork extends QuireChildSpanWork {
  /** Children whose boxes were kept from the previous layout without being placed. */
  reused: number;
}

/** Bounded store of wide container layouts owned by one retained graph. */
export interface QuireWideFlowStore {
  /** Last placement of each origin box, shared by every list of the store. */
  readonly placements: WeakMap<QuireLayoutBox, QuireChildSpanPlacement<QuireLayoutBox>>;
  /** Cumulative work counters. */
  readonly work: QuireWideFlowWork;
  /**
   * @param id - Container input id.
   * @returns Last layout of the container, or undefined.
   */
  read(id: string): QuireWideFlowRecord | undefined;
  /**
   * @param id - Container input id.
   * @param record - Layout produced by the current frame.
   */
  write(id: string, record: QuireWideFlowRecord): void;
}

/** One wide container to lay out. */
export interface QuireWideFlowRequest extends QuireWideFlowGeometry {
  /** Container input whose children are held as spans. */
  readonly input: QuireBlockLayoutInput;
  /** Layouts kept by the owning retained graph; absent for a one-shot layout. */
  readonly store?: QuireWideFlowStore | undefined;
  /**
   * Lays out one child through ordinary block flow.
   *
   * @param child - Child input at its current document position.
   * @param y - Vertical origin of the child.
   * @returns Placed child box before sibling spacing is added.
   */
  readonly layoutChild: (child: QuireBlockLayoutInput, y: number) => QuireLayoutBox;
}
