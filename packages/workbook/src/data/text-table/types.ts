/** Reviewed fields extracted from a bounded set of literal strings. */
export interface WorkbookExtractedTextTable {
  /** Nonempty labels in the displayed and written column order. */
  readonly headers: readonly string[];
  /** Rectangular data, with missing fields represented by null. */
  readonly rows: readonly (readonly (string | null)[])[];
}
