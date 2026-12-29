import type { LevelCounters, NumberingLevels } from "../types";

/** Numbers a paragraph takes part in while changes to the document are undecided. */
export type NumberingCounted =
  /** Unchanged: the original and the accepted numbers, showing the accepted one. */
  | "both"
  /** Deleted: the original numbers only. */
  | "original"
  /** Inserted: the accepted numbers only. */
  | "accepted"
  /** Inserted and then deleted: none, so its marker is empty. */
  | "none";

/** One list paragraph, given to the counter in document order. */
export interface NumberingItem {
  /** Counters the paragraph advances; items with the same key count on from each other. */
  readonly key: string;
  /** Levels of the paragraph's list, which must include its own level. */
  readonly levels: NumberingLevels;
  /** Zero-based level of the paragraph. */
  readonly level: number;
  /** Number the paragraph restarts at. */
  readonly startOverride?: number | null | undefined;
  /** Numbers the paragraph takes part in; `both` when omitted. */
  readonly counted?: NumberingCounted | undefined;
  /** Whether a task is done; null or omitted for a paragraph that is no task. */
  readonly checked?: boolean | null | undefined;
}

/** What a list paragraph shows before its text. */
export interface NumberingMarker {
  /** List family. */
  readonly kind: "ordered" | "bullet" | "task";
  /** Marker text, empty for a paragraph counted as `none`. */
  readonly text: string;
  /** Number of the paragraph at its own level, undefined for a paragraph counted as `none`. */
  readonly value?: number | undefined;
  /** Numbers of all levels at this paragraph, empty for a paragraph counted as `none`. */
  readonly counters: LevelCounters;
}

/** Numbers of every list after a paragraph, by counter key; null before a level's first number. */
export type NumberingCounters = Readonly<Record<string, readonly (number | null)[]>>;

/** Counts the lists of one document or region. */
export interface NumberingCounter {
  /**
   * Counts the next paragraph.
   *
   * @param item - List paragraph, in document order.
   * @returns Its marker.
   */
  next(item: NumberingItem): NumberingMarker;

  /** @returns Numbers with every change accepted, for counting on in the next region. */
  counters(): NumberingCounters;
}
