/** What became of an edit whose review closed without the usual approval or rejection. */
export type ReviewOutcomeKind = "stale" | "stopped" | "in-document" | "handled" | "unknown" | "accepted" | "rejected" | "partial" | "removed";

/** Outcome of a review in people's words. */
export interface ReviewOutcome {
  /** Machine-readable outcome. */
  readonly kind: ReviewOutcomeKind;
  /** Short state shown beside the title. */
  readonly label: string;
  /** Reason and what the person can do. */
  readonly reason: string;
}
