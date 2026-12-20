import type { WorkbookMergeRecipe, WorkbookRemergeOptions } from "./merge/types";
import type { WorkbookAddress, WorkbookCell, WorkbookCellResult, WorkbookRange } from "../../model/types";
import type { WorkbookCellFormat } from "../../presentation/types";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import type { WorkbookAdvancedFilterCopyOptions } from "../filter/advanced/types";
import type { WorkbookPivotTable } from "../pivot/types";
import type { WorkbookForecastOptions, WorkbookForecastOutput } from "./forecast/types";
import type { WorkbookReconciliationOptions, WorkbookReconciliationReuseOptions, WorkbookReconciliationRule, WorkbookReconciliationSummary } from "./reconciliation/types";
import type { workbookSummaryMetrics } from "./summary/metrics";

/** A rectangular input in the current workbook, in user-visible coordinates. */
export interface WorkbookTableSource {
  /** Stable source worksheet. */
  readonly sheetId: string;
  /** A1 rectangle containing data and any leading header rows. */
  readonly range: string;
}

/** Shared options for transforming worksheet data. */
export interface WorkbookTableOptions {
  /** Number of leading rows included as headers. Defaults to one. */
  readonly headers?: number | undefined;
  /** Include manually hidden and filtered rows. */
  readonly includeHidden?: boolean | undefined;
  /** Copy ordinary formatting from source cells. Defaults to true. */
  readonly copyFormats?: boolean | undefined;
  /** Copy evaluated scalars or link data cells to their original locations. */
  readonly contents?: "values" | "links" | undefined;
}

/** Options for partitioning the command's source by one column. */
export interface WorkbookSplitRecordsOptions extends WorkbookTableOptions {
  /** Absolute worksheet column letters within the selected data region. */
  readonly column: string;
  /** Whether rows with a blank key produce a separate group. Defaults to true. */
  readonly includeBlankKeys?: boolean | undefined;
  /** Sheet name prefix for the generated tables. */
  readonly prefix?: string | undefined;
  /** Name reserved for the group whose comparison value is blank. */
  readonly blankName?: string | undefined;
}

/** Output settings for an appended table. */
export type WorkbookTableDestination =
  | { readonly kind: "sheet"; readonly name?: string | undefined }
  | { readonly kind: "range"; readonly sheetId: string; readonly start: string; readonly overwrite?: boolean | undefined };

/** Options for appending the source regions in the requested order. */
export interface WorkbookMergeTablesOptions extends WorkbookTableOptions {
  /** At least two rectangular sources from the same workbook. */
  readonly sources: readonly WorkbookTableSource[];
  /** Use source column position or the last header row as the column key. */
  readonly align?: "position" | "title" | undefined;
  /** Keep the first row in each group of equal, typed, aligned values. */
  readonly deduplicate?: boolean | undefined;
  /** Title of an optional last column labeling where each row came from. */
  readonly sourceColumn?: string | undefined;
  /** Output placement. Defaults to a new worksheet. */
  readonly destination?: WorkbookTableDestination | undefined;
  /** Include added records in the same source columns when refreshing a generated worksheet. */
  readonly followSourceRows?: boolean | undefined;
  /** Refresh a new result worksheet in the same transaction as changes to its sources. */
  readonly autoRefresh?: boolean | undefined;
}

/** Independent rectangular data copies, one for each selected worksheet. */
export interface WorkbookTableCopiesOptions {
  /** Source worksheets and ranges to copy, one per worksheet. */
  readonly sources: readonly WorkbookTableSource[];
  /** Whether ordinary formatting is included. Defaults to true. */
  readonly copyFormats?: boolean | undefined;
}

/** Content captured from the visible records of one filter range. */
export type WorkbookFilterExportMode = "counts" | "chart" | "rows" | "groups";

/** Exact accepted filter labels used to copy records without applying a worksheet filter. */
export interface WorkbookFilterExportSelection {
  /** Nonempty labels compared using the workbook's ordinary column filter semantics. */
  readonly values: readonly string[];
  /** Whether empty cell results qualify. */
  readonly blanks: boolean;
}

/** Snapshot export of a filtered rectangle with one leading header row. */
export interface WorkbookFilterExportOptions extends Pick<WorkbookTableOptions, "copyFormats"> {
  /** Absolute column whose filter labels identify groups. */
  readonly column: string;
  /** Whether to copy all records, partition them, or produce a frequency table. */
  readonly mode: WorkbookFilterExportMode;
  /** Optional explicit values that further constrain the currently visible records. */
  readonly selection?: WorkbookFilterExportSelection | undefined;
}

/** Numeric reductions supported by editable summary formulas. */
export type WorkbookSummaryMetric = typeof workbookSummaryMetrics[number];

/** Options for a new worksheet with selected data and numeric summary rows. */
export interface WorkbookSummaryReportOptions extends WorkbookTableOptions {
  /** Preferred worksheet name. */
  readonly name?: string | undefined;
  /** Source columns in result order. Omit to keep every selected column. */
  readonly columns?: readonly string[] | undefined;
  /** Source columns to total. Omit to detect columns containing numeric values. */
  readonly valueColumns?: readonly string[] | undefined;
  /** Result metrics in order. Omit to include sum and average. */
  readonly metrics?: readonly WorkbookSummaryMetric[] | undefined;
}

/** Options for a single value cell's cached detail worksheet. */
export interface WorkbookPivotDetailOptions {
  /** Stable source PivotTable identity. */
  readonly id: string;
  /** Preferred worksheet name, made unique within the current workbook. */
  readonly name?: string | undefined;
  /** Host-assigned identity of the new worksheet. */
  readonly newSheetId?: string | undefined;
}

/** Heading and destination for a snapshot of distinct displayed text. */
export interface WorkbookUniqueValuesOptions {
  /** Preferred result worksheet name, made unique in the workbook. */
  readonly name?: string | undefined;
  /** Output column heading. */
  readonly label?: string | undefined;
}

/** One self-contained table operation, with a separate export-only copying mode. */
export type WorkbookTableAssemblyAction =
  | { readonly kind: "splitTable"; readonly options: WorkbookSplitRecordsOptions }
  | { readonly kind: "mergeTables"; readonly options: WorkbookMergeTablesOptions }
  | { readonly kind: "remergeTables"; readonly options: WorkbookRemergeOptions }
  | { readonly kind: "reconcileTables"; readonly options: WorkbookReconciliationOptions | WorkbookReconciliationReuseOptions }
  | { readonly kind: "createSummaryReport"; readonly options: WorkbookSummaryReportOptions }
  | { readonly kind: "createForecastReport"; readonly options: WorkbookForecastOptions }
  | { readonly kind: "extractUniqueValues"; readonly options: WorkbookUniqueValuesOptions }
  | { readonly kind: "exportFilterResults"; readonly options: WorkbookFilterExportOptions }
  | { readonly kind: "copyAdvancedFilterResults"; readonly options: WorkbookAdvancedFilterCopyOptions }
  | { readonly kind: "showPivotDetails"; readonly options: WorkbookPivotDetailOptions }
  | { readonly kind: "copyWorksheetTables"; readonly options: WorkbookTableCopiesOptions };

/** A real, currently available worksheet value projected by an assembly plan. */
export type WorkbookTableValue = Extract<WorkbookCellResult, { status: "value" | "error" }>;

/** One numeric summary row and its preview values in output coordinates. */
export interface WorkbookSummaryReportRow {
  /** Zero-based row in the new sheet. */
  readonly row: number;
  /** Label displayed in the source column. */
  readonly label: string;
  /** Numeric metric cells within the table. */
  readonly cells: readonly {
    /** Zero-based result column. */
    readonly column: number;
    /** Computed preview value or worksheet error. */
    readonly value: WorkbookTableValue;
  }[];
}

/** Small row sample and complete dimensions of an output table. */
export interface WorkbookTableOutputPreview {
  /** Name for the newly created output, or the actual destination sheet name. */
  readonly name: string;
  /** Final occupied rectangle when the destination exists already. */
  readonly target?: WorkbookRange | undefined;
  /** Source grouping value when splitting by content. */
  readonly group?: WorkbookTableValue | undefined;
  /** Number of output rows, including copied title rows. */
  readonly rows: number;
  /** Number of output columns after alignment. */
  readonly columns: number;
  /** Number of leading header rows in the result. */
  readonly headers: number;
  /** A bounded, typed sample of output values in the order they will be written. */
  readonly sample: readonly (readonly WorkbookTableValue[])[];
  /** Numeric metrics, including those beyond the leading sample rows. */
  readonly summary?: readonly WorkbookSummaryReportRow[] | undefined;
  /** Future points and plot bounds for a native linear forecast. */
  readonly forecast?: WorkbookForecastOutput | undefined;
}

/** Plan summary shared by the UI, command candidates, and read tool. */
export interface WorkbookTableAssemblyPreview {
  /** Operation represented by the plan. */
  readonly kind: WorkbookTableAssemblyAction["kind"];
  /** Actual selected source rectangles in authoring order. */
  readonly sources: readonly WorkbookRange[];
  /** Preview of each resulting table. */
  readonly outputs: readonly WorkbookTableOutputPreview[];
  /** Number of result data rows, excluding repeated titles. */
  readonly dataRows: number;
  /** Number of empty, excluded, or duplicate data rows omitted from the output. */
  readonly skippedRows: number;
  /** Number of output cells with formula errors represented as text when copying values. */
  readonly errorValues: number;
  /** Number of existing inputs affected by the result rectangle. */
  readonly collisions: number;
  /** Previously generated rectangles left outside the new result and cleared by a refresh. */
  readonly cleared?: readonly WorkbookRange[] | undefined;
  /** Matched and exceptional rows, plus independent currency totals. */
  readonly reconciliation?: WorkbookReconciliationSummary | undefined;
}

/** Location directly in a source worksheet or within a named output of the same batch. */
export type WorkbookTableLink = WorkbookRange | (Omit<WorkbookRange, "sheetId"> & { readonly output: string });

/** One projected cell, with its original position if it comes from a source range. */
export interface WorkbookTableDatum {
  /** Evaluated input or generated literal in the planned column. */
  readonly value: WorkbookTableValue;
  /** Actual source cell. Generated values and missing columns have no source location. */
  readonly source?: WorkbookAddress | undefined;
  /** Optional native formula with the scalar used by the detached preview. */
  readonly formula?: string | undefined;
  /** Format intrinsic to a generated report cell. */
  readonly format?: WorkbookCellFormat | undefined;
  /** Explicit native link for a generated report cell. */
  readonly link?: WorkbookTableLink | undefined;
}

/** Complete output before writing it into a workbook or exporting it. */
export interface WorkbookTableOutput {
  /** Resolved name, final target and dimensions. */
  readonly preview: WorkbookTableOutputPreview;
  /** Ordered title and data rows, mapped to destinations. */
  readonly rows: readonly (readonly WorkbookTableDatum[])[];
  /** Keep worksheet errors typed when reduction formulas depend on the copied values. */
  readonly preserveErrors?: true | undefined;
  /** Bind a native column chart to the first two columns of this frequency table. */
  readonly frequencyChart?: true | undefined;
}

/** Data, formatting and layout ports shared by published and draft queries. */
export interface WorkbookTableReader {
  /** Workbook calendar for date-valued forecasts. */
  readonly dateSystem: "1900" | "1904";
  /** @returns Ordered worksheet records used to allocate conflict-free names. */
  worksheets(): readonly WorkbookWorksheetIdentity[];
  /** @param id - Source identity. @returns Current worksheet name. */
  sheetName(id: string): string;
  /** @param address - Original cell. @returns Canonical input or blank. */
  input(address: WorkbookAddress): WorkbookCell | null;
  /** @param address - Target cell. @returns Whether a stored input or hyperlink is present. */
  occupied(address: WorkbookAddress): boolean;
  /** @param range - Candidate rectangle. @returns The nonempty authored rows within it. */
  inputRows(range: WorkbookRange): Iterable<number>;
  /** @param sheetId - Result worksheet. @returns Its saved merge, when present. */
  mergeRecipe(sheetId: string): WorkbookMergeRecipe | undefined;
  /** @param id - Stable PivotTable identity. @returns The definition and cache in this revision. */
  pivotTable(id: string): WorkbookPivotTable | undefined;
  /** @param address - Original cell. @returns Calculated value at the same revision. */
  result(address: WorkbookAddress): WorkbookCellResult;
  /** @param result - Value or error from the same revision. @param pattern - Effective number format.
   * @returns The installed display projection, when available. */
  formatResult(result: WorkbookCellResult, pattern: string | undefined): string | undefined;
  /** @param address - Source cell. @returns Its visible hyperlink label, when present. */
  hyperlinkLabel(address: WorkbookAddress): string | undefined;
  /** @param address - Original cell. @returns Resolved ordinary format. */
  format(address: WorkbookAddress): WorkbookCellFormat | null;
  /** @param sheetId - Owner. @param row - Zero-based row. @returns Whether manual or filter state hides it. */
  hidden(sheetId: string, row: number): boolean;
  /** @param sheetId - Owner. @param column - Zero-based column. @returns Whether layout hides the column. */
  columnHidden(sheetId: string, column: number): boolean;
  /** @param range - Selection. @returns Intersecting canonical merge regions. */
  mergedRanges(range: WorkbookRange): readonly WorkbookRange[];
}

/** Detached plan used by both preview and write paths. */
export interface WorkbookTablePlan {
  /** Bounded presentation and counts controlling user confirmation. */
  readonly preview: WorkbookTableAssemblyPreview;
  /** Layout and values ready for publication. */
  readonly outputs: readonly WorkbookTableOutput[];
  /** Original recipe of the result being refreshed. */
  readonly refresh?: WorkbookMergeRecipe | undefined;
  /** Confirmed reconciliation rule to install on the first output worksheet. */
  readonly reconciliationRule?: WorkbookReconciliationRule | undefined;
}

/** Confirmable change to worksheet data, with actual output addresses. */
export interface WorkbookTableAssemblyEffect {
  /** Command that produced this effect. */
  readonly kind: Exclude<WorkbookTableAssemblyAction["kind"], "copyWorksheetTables">;
  /** Sources at preparation time. */
  readonly sources: readonly WorkbookRange[];
  /** Native ranges receiving the output. */
  readonly targets: readonly WorkbookRange[];
  /** Obsolete portions of the former output cleared by a refresh. */
  readonly cleared?: readonly WorkbookRange[] | undefined;
  /** Result data rows, excluding titles. */
  readonly dataRows: number;
  /** Number of rows skipped due to visibility, empty content, or deduplication. */
  readonly skippedRows: number;
  /** Occupied destination cells included in the replacement. */
  readonly collisions: number;
  /** Error results represented as literal text. */
  readonly errorValues: number;
  /** Matching summary when the command generated reconciliation sheets. */
  readonly reconciliation?: WorkbookReconciliationSummary | undefined;
  /** Summary formulas written by the one-sheet report command. */
  readonly summary?: readonly WorkbookSummaryReportRow[] | undefined;
  /** Timeline and chart scope of a native forecast result. */
  readonly forecast?: WorkbookForecastOutput | undefined;
}

/** A source rectangle read once during planning. */
export interface WorkbookTableInputRows {
  /** Worksheet range in its actual source coordinates. */
  readonly range: WorkbookRange;
  /** Source title rows, in column order. */
  readonly headers: readonly (readonly WorkbookTableDatum[])[];
  /** Nonempty eligible rows in their original order. */
  readonly data: readonly (readonly WorkbookTableDatum[])[];
  /** Rows skipped when reading the selected source. */
  readonly skipped: number;
}
