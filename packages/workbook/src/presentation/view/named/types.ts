import type { WorkbookFilterColumn, WorkbookSortOptions } from "../../../data/types";
import type { WorkbookRange } from "../../../model/types";

/** Settings for a named view's row order. Its filter owner supplies the range and header. */
export type WorkbookNamedViewSort = Omit<WorkbookSortOptions, "axis" | "header">;

/** One named view's override for an ordinary worksheet filter or native table filter. */
export interface WorkbookNamedViewFilter {
  /** Native table identity, or omitted for the worksheet's ordinary AutoFilter. */
  readonly tableId?: string | undefined;
  /** Last known filter bounds in the owning worksheet. */
  readonly range: Omit<WorkbookRange, "sheetId">;
  /** Complete replacement criteria. An empty list restores all rows for this filter owner. */
  readonly columns: readonly Pick<WorkbookFilterColumn, "column" | "rule">[];
  /** Ordered comparison keys kept with this filter owner when the view is saved. */
  readonly sort?: WorkbookNamedViewSort | undefined;
}

/** Persisted filter conditions available to each individual worksheet session. */
export interface WorkbookNamedSheetView {
  /** Stable definition identity, independent of its display name. */
  readonly id: string;
  /** Unique case-insensitive display name within the owning sheet. */
  readonly name: string;
  /** Filter owners that have saved overrides. */
  readonly filters: readonly WorkbookNamedViewFilter[];
}

/** A transaction over a single definition in the worksheet's saved catalog. */
export type WorkbookNamedViewAction =
  | ({ readonly action: "save" } & Omit<WorkbookNamedSheetView, "id"> & { readonly id?: string | undefined })
  | { readonly action: "rename"; readonly id: string; readonly name: string }
  | { readonly action: "delete"; readonly id: string };
