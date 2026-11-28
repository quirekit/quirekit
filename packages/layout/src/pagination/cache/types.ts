/** Observable counters for one retained pagination checkpoint store. */
export interface QuirePaginationCheckpointStoreCounters {
  /** Number of successful unchanged-prefix reads. */
  readonly prefixHits: number;
  /** Number of reads without a reusable unchanged prefix. */
  readonly prefixMisses: number;
  /** Number of retained prefix pages reused. */
  readonly prefixPagesReused: number;
  /** Number of passes that converged with a previous downstream checkpoint. */
  readonly convergenceHits: number;
  /** Number of incremental passes that did not converge before completion. */
  readonly convergenceMisses: number;
  /** Number of retained suffix pages reused after convergence. */
  readonly suffixPagesReused: number;
  /** Number of boundaries whose retained suffix was verified against current items. */
  readonly convergenceAttempts: number;
  /** Number of retained page records read while verifying suffixes. */
  readonly suffixPagesChecked: number;
  /** Number of pages actually recomputed by the page driver. */
  readonly pagesRecomputed: number;
  /** Number of complete checkpoint streams committed. */
  readonly stores: number;
}
