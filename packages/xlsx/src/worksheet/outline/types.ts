import type { WorkbookAxisOutline, WorkbookAxisSpan, WorkbookDimensionSpan, WorkbookOutlineLevel } from "@quirekit/workbook";

/** Outline information directly expressed in one native axis. */
export interface XlsxNativeOutlineAxis {
  /** Summary direction from the worksheet's outline properties. */
  readonly summaryBefore: boolean;
  /** Native detail levels. */
  readonly levels: readonly WorkbookOutlineLevel[];
  /** Positions carrying a positive native hidden flag. */
  readonly hidden: readonly WorkbookAxisSpan[];
  /** Summary positions carrying a collapse marker. */
  readonly markers: ReadonlySet<number>;
}

/** Manual visibility that would otherwise be conflated with a native fold. */
export interface XlsxOutlineAttribution {
  /** Hand-hidden rows within folds. */
  readonly row?: readonly WorkbookAxisSpan[] | undefined;
  /** Hand-hidden columns within folds. */
  readonly column?: readonly WorkbookAxisSpan[] | undefined;
}

/** Detached supplemental data for one axis of a worksheet. */
export interface XlsxOutlineAxisMetadata {
  /** Exact groups with an independent collapsed state. */
  readonly folds: WorkbookAxisOutline["collapsed"];
  /** Manual hidden positions within those groups. */
  readonly manual: readonly WorkbookAxisSpan[];
}

/** A column record segment that may also carry independent outline fields. */
export interface XlsxColumnLayoutSpan extends WorkbookDimensionSpan {
  /** Zero clears the prior native detail depth. */
  readonly outlineLevel?: number;
  /** Explicit false clears the summary marker. */
  readonly collapsed?: boolean;
}
