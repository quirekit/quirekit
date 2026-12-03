import type { WorkbookAddress, WorkbookCell, WorkbookCellResult, WorkbookRange } from "../../../model/types";

/** Criteria settings shared by the in-place and copy commands. */
export interface WorkbookAdvancedFilterOptions {
  /** A1 rectangle on the list worksheet, starting with the criteria headings. */
  readonly criteria?: string | undefined;
  /** Keep the first match for each complete typed record. */
  readonly uniqueOnly?: boolean | undefined;
}

/** Saved settings for a worksheet's last in-place advanced filter. */
export interface WorkbookAdvancedFilter {
  /** Formula and comparison inputs on the same worksheet as the filtered list. */
  readonly criteria?: WorkbookRange | undefined;
  /** Whether repeated records were removed by the last application. */
  readonly uniqueOnly: boolean;
}

/** Values and geometry at one worksheet revision. */
export interface WorkbookAdvancedFilterReader {
  /** Workbook calendar used to compare ISO dates with serial values. */
  readonly dateSystem: "1900" | "1904";
  /** Authored input, so a predicate is available independently of its cached cell result. */
  readonly input: (address: WorkbookAddress) => WorkbookCell | null;
  /** Evaluated or literal value at the requested address. */
  readonly result: (address: WorkbookAddress) => WorkbookCellResult;
  /** Whether an area crosses a merged cell. */
  readonly intersectsMerge: (range: WorkbookRange) => boolean;
}

/** Completed matches in the original list coordinates. */
export interface WorkbookAdvancedFilterSelection {
  /** Text headings normalized for comparisons and mapped to source columns. */
  readonly headings: ReadonlyMap<string, number>;
  /** Matching data rows in list order. */
  readonly rows: readonly number[];
}

/** Copy matched records to an explicit position in the same workbook. */
export interface WorkbookAdvancedFilterCopyOptions extends WorkbookAdvancedFilterOptions {
  /** Destination using either a single anchor or a row of source headings. */
  readonly destination: WorkbookAdvancedFilterCopyDestination;
  /** Keep source formatting unless explicitly disabled. */
  readonly copyFormats?: boolean | undefined;
  /** Match the preview's row count before writing to a previously reviewed destination. */
  readonly expectedDataRows?: number | undefined;
}

/** One location for a materialized result. */
export type WorkbookAdvancedFilterCopyDestination = {
  /** Worksheet ID, independent of its display name. */
  readonly sheetId: string;
  /** Explicit consent to replace existing result input or hyperlinks. */
  readonly overwrite?: boolean | undefined;
} & (
  /** Copy all fields and create the headings at one cell. */
  { readonly start: string; readonly headers?: undefined }
  /** Keep existing headings and use them to select and order fields. */
  | { readonly headers: string; readonly start?: undefined }
);
