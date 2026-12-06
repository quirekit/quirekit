/** Page position of one anchored object accepted by a page feedback pass. */
export interface QuirePagePlacementRecord {
  /** Zero-based page holding the object. */
  readonly pageIndex: number;
  /** Object left edge measured from the page's left edge. */
  readonly x: number;
  /** Object top edge measured from the page's top edge. */
  readonly y: number;
}

/** Page positions of anchored objects by source-anchor id, recorded by one feedback pass. */
export type QuirePagePlacementRecords = ReadonlyMap<string, QuirePagePlacementRecord>;

/** Cycle tracker shared by the passes of one page feedback convergence run. */
export interface QuirePageFeedbackCycle<TFeedback> {
  /** Objects held at fixed page positions so far, by source-anchor id. */
  readonly pins: QuirePagePlacementRecords | undefined;
  /**
   * Records one pass.
   * @param signature - Exact signature of the pass's feedback.
   * @param placements - Object page positions measured by the pass.
   * @param feedback - Feedback derived by the pass.
   * @returns Feedback of every pass in a repeat that pinning cannot break, otherwise nothing.
   */
  observe(signature: string, placements: QuirePagePlacementRecords, feedback: TFeedback): readonly TFeedback[] | undefined;
}
