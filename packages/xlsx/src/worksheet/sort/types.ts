import type { WorkbookRange } from "@quirekit/workbook";

/** Legal rectangles for a native sort bound to a table or filter. */
export interface XlsxDataSortRegion {
  /** Full sortable data body, excluding the header and totals. */
  readonly body: WorkbookRange;
  /** Alternate declaration including the header when accepted for this owner. */
  readonly headedRange?: WorkbookRange | undefined;
  /** Verified WPS header row for a single-cell column locator. */
  readonly wpsHeader?: number | undefined;
}
