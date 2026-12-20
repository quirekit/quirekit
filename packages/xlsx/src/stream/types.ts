import type { WorkbookCellResult, WorkbookRange } from "@quirekit/workbook";

/** One nonempty source position, always in zero-based worksheet coordinates. */
export interface XlsxViewCell {
  /** Original row. */
  readonly row: number;
  /** Original column. */
  readonly column: number;
  /** Typed literal or saved formula result, never an executable formula. */
  readonly result: WorkbookCellResult;
  /** Effective source number format if supplied. */
  readonly numberFormat?: string;
}

/** Counts for the entire verified column, including filtered and hidden rows. */
export interface XlsxColumnSummary {
  /** Number of numeric inputs and saved numeric results. */
  readonly count: number;
  /** Complete finite sum, withheld when there are unresolved results or errors. */
  readonly sum: number | null;
  /** Formulas without a usable saved result. */
  readonly missing: number;
  /** Stored error values. */
  readonly errors: number;
  /** Text and boolean values excluded from the sum. */
  readonly other: number;
}

/** Source columns for a whole-sheet breakdown, before formatting or filtering. */
export interface XlsxGroupQuery {
  /** Zero-based column to total. */
  readonly column: number;
  /** Zero-based column containing the exact group keys. */
  readonly by: number;
  /** Explicitly exclude the first occupied row as a header. Defaults to false. */
  readonly skipFirstRow?: boolean;
}

/** Rows with the same saved value, retaining the original source location. */
export interface XlsxColumnGroup extends XlsxColumnSummary {
  /** Null for an absent cell. Empty text remains a distinct key. */
  readonly key: string | number | boolean | null;
  /** Zero-based row of the first member, including hidden rows. */
  readonly firstRow: number;
  /** Occupied rows in this group, including rows with an empty amount. */
  readonly rows: number;
}

/** Full coverage for one query. Empty amounts equal rows minus the four category counts. */
export interface XlsxGroupSummary extends XlsxColumnSummary {
  /** Occupied data rows in the entire sheet after the optional header exclusion. */
  readonly rows: number;
  /** In first occurrence order. No partial results are returned on failure. */
  readonly groups: readonly XlsxColumnGroup[];
}

/** Physical progress. Partial rows are for display only. */
export interface XlsxViewProgress {
  /** The component currently being verified. Row counts can stay constant during text decoding. */
  readonly part?: "worksheet" | "sharedStrings";
  /** Decoded bytes of shared strings and the selected worksheet. */
  readonly bytes: number;
  /** Expected bytes of both parts. */
  readonly total: number;
  /** Number of populated cells read. */
  readonly cells: number;
  /** Physical rows processed, excluding implicit gaps. */
  readonly rows: number;
  /** Scanned extent so far. */
  readonly range: WorkbookRange | undefined;
  /** Early, bounded preview before final validation. */
  readonly preview?: readonly XlsxViewCell[];
}

/** One independent worksheet scan. */
export interface XlsxViewOptions {
  /** Cancel between file slices. */
  readonly signal?: AbortSignal;
  /** Lower the retained index allowance on constrained devices. */
  readonly memoryBytes?: number;
  /** Receives a first page and bounded progress notifications. */
  readonly progress?: (state: XlsxViewProgress) => void;
}

/** Verified, compact working set for one worksheet. */
export interface XlsxSheetView {
  /** Actual data extent, never inferred from the producer's dimension hint. */
  readonly range: WorkbookRange | undefined;
  /** Stored scalar values and formula positions. */
  readonly cells: number;
  /** Native row count. */
  readonly rows: number;
  /** Native formulas, including those without cached results. */
  readonly formulas: number;
  /** Saved error values with associated metadata. They may be placeholders for rich data, including images. */
  readonly metadataErrors?: number;
  /** True when this sheet alone already rules out ordinary editing. Full admission still checks all parts. */
  readonly exceedsEditBudget: boolean;
  /** Some native rows could qualify for compact storage. This never admits an edit on its own. */
  readonly compactCandidate: boolean;
  /** A full independent-row check may fit the bounded evaluation budget. */
  readonly rowCalculationCandidate: boolean;
  /** Approximate retained block and string storage in bytes. */
  readonly indexedBytes: number;
  /** @param column - Zero-based worksheet column. @returns Full column counts and sum. */
  summary(column: number): XlsxColumnSummary;
  /** @param query - Whole-column projection. @returns At most 256 complete groups in source order. */
  groupSummary?(query: XlsxGroupQuery): XlsxGroupSummary;
  /** @param range - Bounded source rectangle. @returns Ordered nonempty cells in that rectangle. */
  read(range: WorkbookRange): readonly XlsxViewCell[];
}

/** Browser-local workbook directory. The file remains owned by the caller. */
export interface XlsxView {
  /** Only visible worksheets may be selected. */
  readonly sheets: readonly {
    /** Visible worksheet identifier. */
    readonly id: string;
    /** Display name from the workbook. */
    readonly name: string;
    /** Declared expanded worksheet bytes. */
    readonly bytes: number;
    /** Other sheets together require a separate scan before the workbook can open automatically. */
    readonly otherSheetsNeedScan?: boolean;
  }[];
  /** Initial visible sheet resolved from the workbook's active tab. */
  readonly initialSheetId: string;
  /** Source calendar for display and extraction. */
  readonly dateSystem: "1900" | "1904";
  /** All declared expanded bytes, including unrelated media and hidden sheets. */
  readonly expanded: number;
  /** Whether ordinary package limits already rule out full editing. */
  readonly viewOnly: boolean;
  /** The global text table requires explicit admission even when the initial worksheet is small. */
  readonly largeSharedStrings?: boolean;
  /** Whether to inspect worksheet data before constructing the editable model. */
  readonly needsScan: boolean;
  /** @param id - Visible worksheet identifier. @param options - Task limits and hooks.
   * @returns A complete index, published only after XML, size and checksum checks. */
  scan(id: string, options?: XlsxViewOptions): Promise<XlsxSheetView>;
}
