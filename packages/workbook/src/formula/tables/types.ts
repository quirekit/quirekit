/** Physical portions Excel exposes from a named table. */
export type WorkbookTableSection = "all" | "headers" | "data" | "totals" | "row";

/** Decoded column and its writable text span within one bracketed reference. */
export interface WorkbookTableColumnSelector {
  /** Exact heading used for binding. */
  readonly name: string;
  /** Inclusive start of the heading text after its opening delimiter. */
  readonly start: number;
  /** Exclusive end of the heading text before its closing delimiter. */
  readonly end: number;
  /** Whether an inner bracket pair already protects the heading. */
  readonly nested: boolean;
}

/** Parsed portions and optional column interval of one structured reference. */
export interface WorkbookTableSelectors {
  /** Body by default, or the explicitly selected portions. */
  readonly sections: readonly WorkbookTableSection[];
  /** Exact decoded first column heading. */
  readonly first?: WorkbookTableColumnSelector | undefined;
  /** Exact decoded final heading for a visible contiguous column span. */
  readonly last?: WorkbookTableColumnSelector | undefined;
}
