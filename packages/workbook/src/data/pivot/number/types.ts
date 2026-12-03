/** Interval grouping for one ordinary number field on the row or column axis. */
export interface WorkbookPivotNumberGroup {
  /** Zero-based source column. */
  readonly field: number;
  /** Positive width of each interval. */
  readonly interval: number;
  /** Inclusive lower bound. Omit to follow the smallest cached value. */
  readonly start?: number | undefined;
  /** Inclusive upper bound. Omit to follow the largest cached value. */
  readonly end?: number | undefined;
  /** Labels and order retained from a supported native cache. */
  readonly labels?: WorkbookPivotNumberLabels | undefined;
}

/** Imported item labels and the effective range on which those items depend. */
export interface WorkbookPivotNumberLabels {
  /** Lower bound used by the producer. */
  readonly start: number;
  /** Upper bound used by the producer. */
  readonly end: number;
  /** Whether the source and bounds use discrete integer labels. */
  readonly integer: boolean;
  /** Lower outlier, interval labels, then upper outlier in native order. */
  readonly items: readonly string[];
  /** Producer's display order, as indexes into the original item list. */
  readonly order?: readonly number[] | undefined;
}

/** Source data available for resolving an automatic numeric range. */
export interface WorkbookPivotNumberSource {
  /** Minimum cached value. */
  readonly minimum: number;
  /** Maximum cached value. */
  readonly maximum: number;
  /** Whether every cached value is a safe integer. */
  readonly integer: boolean;
}

/** One materialized field whose ordinal space is shared with the native cache. */
export interface WorkbookPivotResolvedNumberField extends WorkbookPivotNumberLabels {
  /** Numeric source field index, unchanged in the expanded axis layout. */
  readonly field: number;
  /** Width of each interval. */
  readonly interval: number;
  /** Whether the lower bound comes from the cache. */
  readonly autoStart: boolean;
  /** Whether the upper bound comes from the cache. */
  readonly autoEnd: boolean;
}
