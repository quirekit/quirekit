import type { WorkbookAutoFilter } from "../../../data/types";
import type { WorkbookCalculatedTableColumn } from "../../../data/structured-table/types";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookCellBorder, WorkbookCellFormat } from "../../types";

/** Regions available for differential formatting of a structured table. */
export type WorkbookTableStyleRegion = "wholeTable" | "firstColumnStripe" | "secondColumnStripe" | "firstRowStripe" | "secondRowStripe"
  | "lastColumn" | "firstColumn" | "headerRow" | "totalRow" | "firstHeaderCell" | "lastHeaderCell" | "firstTotalCell" | "lastTotalCell";

/** A differential format for one rectangle or recurring stripe. */
export interface WorkbookTableStyleElement {
  /** Number of rows or columns in the stripe, defaulting to one. */
  readonly size?: number | undefined;
  /** Formatting and outline edges of the region. */
  readonly format: WorkbookCellFormat;
  /** Edges between adjacent rows within the region. */
  readonly horizontal?: WorkbookCellBorder | null | undefined;
  /** Edges between adjacent columns within the region. */
  readonly vertical?: WorkbookCellBorder | null | undefined;
}

/** Enabled style regions resolved in the source workbook's palette. */
export type WorkbookTableStyleElements = Readonly<Partial<Record<WorkbookTableStyleRegion, WorkbookTableStyleElement>>>;

/** Source table filter and its persisted button visibility. */
export interface WorkbookSourceTableFilter {
  /** Conditions and their data range, excluding totals. */
  readonly value: WorkbookAutoFilter;
  /** Absolute indices of columns whose source buttons are hidden. */
  readonly hiddenButtons: readonly number[];
}

/** Retained layout of a native table. */
export interface WorkbookSourceTable {
  /** Stable identity when the native definition can join workbook transactions. */
  readonly id?: string | undefined;
  /** Table name displayed by the source workbook. */
  readonly name: string;
  /** Native table column names in sheet order, when the metadata was understood. */
  readonly columns?: readonly string[] | undefined;
  /** Declared scalar formulas for the table's calculated columns. */
  readonly calculatedColumns?: readonly WorkbookCalculatedTableColumn[] | undefined;
  /** Inclusive area including visible heading and totals rows. */
  readonly range: WorkbookRange;
  /** Whether the first row is the heading. */
  readonly header: boolean;
  /** Whether the last row is the totals row. */
  readonly totals: boolean;
  /** Resolved differential style. */
  readonly elements: WorkbookTableStyleElements;
  /** Source conditions and header controls, if their semantics can be represented. */
  readonly filter?: WorkbookSourceTableFilter | undefined;
}
