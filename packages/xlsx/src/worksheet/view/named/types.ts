import type { WorkbookAutoFilter } from "@quirekit/workbook";

/** One current filter's geometry and optional reconciliation identifiers from the package. */
export interface XlsxNamedViewFilterOwner {
  /** Excel's zero for a worksheet filter or native table serial. */
  readonly serial: number;
  /** Workbook identity of the table, when this is a table filter. */
  readonly tableId?: string | undefined;
  /** Optional Excel revision UID of the whole filter. */
  readonly uid?: string | undefined;
  /** Column revision UIDs in physical table order. */
  readonly columnUids?: readonly (string | undefined)[] | undefined;
  /** Filter area in current coordinates. */
  readonly range: WorkbookAutoFilter["range"];
}
