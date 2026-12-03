import type { WorkbookAddress, WorkbookValue } from "../../model/types";

/** Optional title row skipped in duplicate-value analysis. */
export interface WorkbookDuplicateFrequencyOptions {
  /** Exclude the first selected row. */
  readonly headers?: boolean | undefined;
  /** Zero-based group cursor. */
  readonly offset?: number | undefined;
  /** Maximum number of group records returned, from 1 to 100. */
  readonly limit?: number | undefined;
}

/** A repeated typed value in a selected worksheet rectangle. */
export interface WorkbookDuplicateFrequency {
  /** Authored or calculated value, using the first encountered spelling. */
  readonly value: WorkbookValue;
  /** Number of cells in the group, including the first one. */
  readonly count: number;
  /** Earliest matched cell in row-major order. */
  readonly first: WorkbookAddress;
}

/** Summary and one bounded page of repeated-value counts. */
export interface WorkbookDuplicateFrequencyPage {
  /** Count of distinct values appearing more than once. */
  readonly groupCount: number;
  /** Number of cells in all repeated-value groups. */
  readonly repeatedCells: number;
  /** Number of nonblank, successfully computed values examined. */
  readonly comparedCells: number;
  /** Requested page sorted by descending count and then earliest cell. */
  readonly groups: readonly WorkbookDuplicateFrequency[];
  /** Offset for the next page, or null when exhausted. */
  readonly nextOffset: number | null;
}

/** Options for an atomic worksheet and optional chart report. */
export interface WorkbookDuplicateReportOptions {
  /** Exclude the first selected row. */
  readonly headers?: boolean | undefined;
  /** Include a native column chart for the highest counts. */
  readonly chart?: boolean | undefined;
  /** Name stem for the new worksheet, with a suffix allocated on collision. */
  readonly name?: string | undefined;
  /** Caller-generated new worksheet identity. */
  readonly sheetId?: string | undefined;
  /** Labels for the source value and occurrence-count columns. */
  readonly labels?: readonly [string, string] | undefined;
}
