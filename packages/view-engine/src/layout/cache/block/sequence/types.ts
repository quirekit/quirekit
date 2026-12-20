import type { QuireBlockLayoutInput } from "../../../engine/block-types";
import type { QuireChildSpanList, QuireChildSpanPlacement, QuireChildSpanWork } from "@quirekit/layout/block-flow";

/** Child inputs collected for one wide container, kept for the next collection pass. */
export interface QuireContainerInputRecord {
  /** Interned measurement context shared by every child of the collection. */
  readonly context: object;
  /** Content width the children were collected against. */
  readonly width: number;
  /** Absolute document position of the container content start. */
  readonly contentStart: number;
  /** Size of the container content in document positions. */
  readonly contentSize: number;
  /** Immutable child nodes in source order. */
  readonly children: readonly object[];
  /** One collected input per child, held as spans. */
  readonly list: QuireChildSpanList<QuireBlockLayoutInput>;
}

/** Work counters of one container input store. */
export interface QuireContainerInputWork extends QuireChildSpanWork {
  /** Children taken from unchanged spans without a per-child lookup. */
  reused: number;
}

/** Bounded store of child-input records, one per wide container and width. */
export interface QuireContainerInputStore {
  /** Last placement of each origin input, shared by every list of the store. */
  readonly placements: WeakMap<QuireBlockLayoutInput, QuireChildSpanPlacement<QuireBlockLayoutInput>>;
  /** Cumulative work counters. */
  readonly work: QuireContainerInputWork;
  /**
   * @param key - Container path and collection width.
   * @returns Record of the previous collection, or undefined.
   */
  read(key: string): QuireContainerInputRecord | undefined;
  /**
   * @param key - Container path and collection width.
   * @param record - Children collected by the current pass.
   */
  write(key: string, record: QuireContainerInputRecord): void;
  /** Drops every record and resets the counters. */
  clear(): void;
}
