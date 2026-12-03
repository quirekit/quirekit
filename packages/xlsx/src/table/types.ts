import type { WorkbookSourceTable, WorkbookStructuredTableSorts, WorkbookTableTotal } from "@quirekit/workbook";

/** An understood native relation and its table layout. */
export interface XlsxSourceTable {
  /** Exact relationship owner path. */
  readonly owner: string;
  /** Target table part. */
  readonly path: string;
  /** Workbook-wide numeric table ID. */
  readonly id: number;
  /** Programmatic name, when different from the name used in formulas. */
  readonly internalName: string;
  /** Source presentation and column binding. */
  readonly layout: WorkbookSourceTable;
  /** Decoded conditions for each native owner. */
  readonly sorts?: WorkbookStructuredTableSorts;
  /** Whether data-only edits can leave this entire table part unchanged. */
  readonly dataWritable: boolean;
  /** Ordinary column settings retained while the totals row is hidden. */
  readonly hiddenTotals?: readonly WorkbookTableTotal[] | undefined;
}
