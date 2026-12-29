/** Marker wording of one compaction. */
export interface CompactionLabel {
  /** Outcome or progress. */
  readonly title: string;
  /** Estimated context before and after, empty until known. */
  readonly sizes: string;
}
