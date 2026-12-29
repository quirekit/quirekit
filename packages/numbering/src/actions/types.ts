import type { NumberingLevel } from "../types";

/** One numbered paragraph; bullets and tasks are left out. */
export interface SequenceItem {
  /** Counters the paragraph advances, as given to the counter. */
  readonly key: string;
  /** Zero-based level. */
  readonly level: number;
  /** Definition of that level. */
  readonly definition: Pick<NumberingLevel, "format" | "text">;
  /** Number the paragraph restarts at. */
  readonly startOverride?: number | null | undefined;
}

/** What "restart numbering" and "continue numbering" can do at a paragraph. */
export interface SequenceActions {
  /** Whether the paragraph can start its numbers over. */
  readonly canRestart: boolean;
  /** Whether the paragraph can count on from an earlier one. */
  readonly canContinue: boolean;
  /**
   * Index of the paragraph whose list to join. The paragraph's own index means that dropping its restart is enough;
   * null means there is nothing earlier to join.
   */
  readonly continueFrom: number | null;
}
