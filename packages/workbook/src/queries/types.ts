import type { WorkbookAddress, WorkbookCellRead, WorkbookRange, WorkbookValue } from "../model/types";
import type { WorkbookCellAppearance } from "../presentation/types";
import type { WorkbookConditionalColors, WorkbookConditionalIcon } from "../presentation/conditional/types";

/** Pagination over the cells of a rectangle in row-major order. */
export interface WorkbookRangeReadOptions {
  /** Number of positions skipped from the top left. */
  readonly offset?: number | undefined;
  /** Positions to return, up to 200. */
  readonly limit?: number | undefined;
  /** Include cell formatting in a range page. */
  readonly includeFormat?: boolean | undefined;
}

/** A bounded projection of a rectangular range. */
export interface WorkbookRangePage {
  /** Source revision. */
  readonly revision: number;
  /** Complete requested range. */
  readonly range: WorkbookRange;
  /** Number of underlying positions in the requested rectangle. */
  readonly totalCells: number;
  /** Cells on this page, including blank cells. */
  readonly cells: readonly WorkbookCellRead[];
  /** Offset for the next page, or null at the end. */
  readonly nextOffset: number | null;
}

/** Comparison against one actual worksheet column. */
export interface WorkbookFilter {
  /** Absolute zero-based column in the source rectangle. */
  readonly column: number;
  /** Comparison. Ordering comparisons are for numeric values. */
  readonly op: "eq" | "ne" | "gt" | "gte" | "lt" | "lte";
  /** Operand, with null for blank. */
  readonly value: WorkbookValue | null;
}

/** Selects a projection of matching rows. */
export interface WorkbookSliceRequest {
  /** Source rectangle. Every row in it is treated as data. */
  readonly range: WorkbookRange;
  /** Absolute zero-based columns returned in caller order. */
  readonly columns: readonly number[];
  /** Conjunctive filters; omitted or empty includes all rows. */
  readonly where?: readonly WorkbookFilter[] | undefined;
  /** Number of matched rows skipped before the page. */
  readonly offset?: number | undefined;
  /** Maximum matched rows returned, subject to the cell budget. */
  readonly limit?: number | undefined;
}

/** One source row in the queried page. */
export interface WorkbookSliceRow {
  /** Its absolute zero-based row. */
  readonly row: number;
  /** Data projected in the requested column order. */
  readonly cells: readonly WorkbookCellRead[];
}

/** Bounded rows with counts for the whole native query. */
export interface WorkbookSlice {
  /** Source revision. */
  readonly revision: number;
  /** Complete source rectangle. */
  readonly range: WorkbookRange;
  /** Number of source rows scanned. */
  readonly scannedRows: number;
  /** Count for the entire filter, independent of page size. */
  readonly matchedRows: number;
  /** Bounded source rows. */
  readonly rows: readonly WorkbookSliceRow[];
  /** Continuation offset in matched rows. */
  readonly nextOffset: number | null;
}

/** Computes a number over every matching source row. */
export interface WorkbookAggregateRequest {
  /** Source rectangle. Every row in it is treated as data. */
  readonly range: WorkbookRange;
  /** Absolute zero-based numeric column. */
  readonly column: number;
  /** Numeric reduction. Count counts numeric values. */
  readonly op: "sum" | "count" | "average" | "min" | "max";
  /** Conjunctive filters on source columns. */
  readonly where?: readonly WorkbookFilter[] | undefined;
}

/** Aggregate and the numbers of rows underlying it. */
export interface WorkbookAggregate {
  /** Source revision. */
  readonly revision: number;
  /** Complete source rectangle. */
  readonly range: WorkbookRange;
  /** Absolute zero-based numeric column. */
  readonly column: number;
  /** Reduction used. */
  readonly op: WorkbookAggregateRequest["op"];
  /** Source rows visited. */
  readonly scannedRows: number;
  /** Rows meeting all filters. */
  readonly matchedRows: number;
  /** Number values included in the result. */
  readonly numericCount: number;
  /** Calculated amount, or null if average, min or max has no inputs. */
  readonly value: number | null;
}

/** Session access used by the native, read-only queries. */
export interface WorkbookQueryReader {
  /** Canonical content revision. */
  readonly revision: number;
  /** @param sheetId - Sheet to validate. */
  checkSheet(sheetId: string): void;
  /** @param sheetId - Source sheet. @param row - Absolute row. @param column - Absolute column. @returns One typed cell. */
  cell(sheetId: string, row: number, column: number): WorkbookCellRead;
  /** @param address - A cell in a verified query. @returns Effective format on this revision. */
  format(address: WorkbookAddress): WorkbookCellAppearance;
  /** @param address - A cell in a formatted read. @returns Active conditional colors when available. */
  conditionalColors?(address: WorkbookAddress): WorkbookConditionalColors | undefined;
  /** @param address - A cell in a formatted read. @returns Its active conditional glyph when available. */
  conditionalIcon?(address: WorkbookAddress): WorkbookConditionalIcon | undefined;
}
