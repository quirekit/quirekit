import type { QuireTextFragment } from "../types";

/** Retained per-line ranges used by textblock tail checkpoints. */
export interface QuireTextblockTailLineCheckpoints {
  /** Text start offsets, relative to content start, for each visual line. */
  readonly fromOffsets: readonly number[];
  /** Text end offsets, relative to content start, for each visual line. */
  readonly toOffsets: readonly number[];
  /** Local y coordinates for each visual line. */
  readonly yCoordinates: readonly number[];
}

/** Checkpoint where retained prefix fragments stop and suffix layout restarts. */
export interface QuireTextblockTailCheckpoint {
  /** Previous fragment array that owns the retained prefix. */
  readonly sourceFragments: readonly QuireTextFragment[];
  /** Exclusive fragment index where the retained prefix stops. */
  readonly prefixEndIndex: number;
  /** Text offset, relative to content start, where suffix layout restarts. */
  readonly textOffset: number;
  /** Local y coordinate for the restarted line. */
  readonly y: number;
}
/** Cached last-known simple textblock shape used for local edit reuse. */
export interface QuireRetainedTextblockShape {
  /** Content width the fragments were shaped against. */
  readonly width: number;
  /** Stable block id embedded in fragment ids. */
  readonly id: string;
  /** Document position at the textblock content start. */
  readonly contentStart: number;
  /** Style and direction signature for the single retained inline run. */
  readonly runSignature: string;
  /** Full plain-text content of the retained single inline run. */
  readonly text: string;
  /** Shaped fragments retained for the textblock. */
  readonly fragments: readonly QuireTextFragment[];
  /** Retained line checkpoints for one-fragment-per-line local reuse. */
  readonly lineCheckpoints?: QuireTextblockTailLineCheckpoints | undefined;
  /** Whether the retained fragments were produced by native metric layout only. */
  readonly usesNativeMetricLayout?: boolean | undefined;
  /** Last successful bounded convergence probe size for repeated local edits. */
  readonly convergenceLookaheadLines?: number | undefined;
}
/** Textblock-local text edit metadata derived from a transaction step. */
export interface QuireTextblockTailTextEditHint {
  /** Textblock-local offset where the edit starts in the current document. */
  readonly offset: number;
  /** Number of UTF-16 text positions inserted by the edit. */
  readonly inserted: number;
  /** Number of UTF-16 text positions deleted by the edit. */
  readonly deleted: number;
}
