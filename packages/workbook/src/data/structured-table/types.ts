import type { WorkbookRange } from "../../model/types";
import type { WorkbookStructuredTableSorts } from "../sort/types";
import type { WorkbookAutoFilter } from "../types";

/** Authored native table definition in one workbook revision. */
export interface WorkbookStructuredTable {
  /** Stable object identity independent of its name and location. */
  readonly id: string;
  /** Workbook-wide, case-insensitive name used in formulas. */
  readonly name: string;
  /** Inclusive address including any header and totals rows. */
  readonly range: WorkbookRange;
  /** Headings in physical column order. */
  readonly columns: readonly string[];
  /** Whether the first row stores the visible headings. */
  readonly header: boolean;
  /** Whether the last row is reserved for totals. */
  readonly totals: boolean;
  /** Formula templates for new rows, independently of the actual cell inputs. */
  readonly calculatedColumns?: readonly WorkbookCalculatedTableColumn[] | undefined;
  /** Last saved column calculations and labels when the totals row is hidden. */
  readonly hiddenTotals?: readonly WorkbookTableTotal[] | undefined;
  /** Whether the native table has filter controls. */
  readonly showFilter: boolean;
  /** Active column criteria and their last applied row visibility. */
  readonly filter?: WorkbookAutoFilter | undefined;
  /** Saved sort rules for the data body, keyed by their native owner. */
  readonly sorts?: WorkbookStructuredTableSorts | undefined;
}

/** A native calculated column with a scalar SpreadsheetML formula. */
export interface WorkbookCalculatedTableColumn {
  /** Zero-based worksheet column. */
  readonly column: number;
  /** Formula anchored at the first data row, including the leading equals sign. */
  readonly formula: string;
}

/** Column formulas to create, update or remove in one native table. */
export interface WorkbookCalculatedTableColumnOptions {
  /** Stable table identity. */
  readonly id: string;
  /** Column changes in the current worksheet's coordinates. */
  readonly columns: readonly WorkbookCalculatedTableColumnEdit[];
}

/** Edit to the formula template of one native table column. */
export interface WorkbookCalculatedTableColumnEdit {
  /** Physical A1 column label. */
  readonly column: string;
  /** Formula at the first data row or null to stop filling new rows. */
  readonly formula: string | null;
  /** Whether to replace every input in the column's data body. */
  readonly replaceExisting?: boolean | undefined;
}

/** Native column aggregation tokens from SpreadsheetML. */
export type WorkbookTableAggregation = "average" | "count" | "countNums" | "max" | "min" | "stdDev" | "sum" | "var";

/** One remembered input with a lossless native table representation. */
export type WorkbookTableTotalInput =
  | { readonly kind: "aggregate"; readonly aggregation: WorkbookTableAggregation }
  | { readonly kind: "label"; readonly text: string }
  | { readonly kind: "formula"; readonly formula: string };

/** Hidden totals configuration at one physical column. */
export interface WorkbookTableTotal {
  /** Zero-based worksheet column. */
  readonly column: number;
  /** Input restored when the row is shown. */
  readonly input: WorkbookTableTotalInput;
}

/** Edits applied to a table's totals row at the same revision. */
export interface WorkbookTableTotalsOptions {
  /** Stable native table identity. */
  readonly id: string;
  /** Whether to open or close the totals strip. Omission keeps its visibility. */
  readonly visible?: boolean | undefined;
  /** Column calculations to apply after enabling, with `none` clearing a cell. */
  readonly columns?: readonly WorkbookTableTotalColumn[] | undefined;
}

/** Calculation selected for one totals cell. */
export interface WorkbookTableTotalColumn {
  /** Worksheet column label in A1 notation. */
  readonly column: string;
  /** Native aggregate or an explicit clear. */
  readonly aggregation: WorkbookTableAggregation | "none";
}

/** A table's exact predecessor and successor in the workbook journal. */
export interface WorkbookStructuredTableChange {
  /** Identity shared by both definitions. */
  readonly id: string;
  /** Definition before the edit, or null on creation. */
  readonly before: WorkbookStructuredTable | null;
  /** Definition after the edit, or null when undoing creation. */
  readonly after: WorkbookStructuredTable | null;
}

/** Options for creating a table or updating an existing definition at the target range. */
export interface WorkbookStructuredTableOptions {
  /** Existing table identity from the workbook directory. Omission creates a table. */
  readonly id?: string | undefined;
  /** Workbook-wide table name. Omission keeps the current name or assigns a default. */
  readonly name?: string | undefined;
  /** Native filter controls in the header. Omission keeps the original setting. */
  readonly showFilter?: boolean | undefined;
}
