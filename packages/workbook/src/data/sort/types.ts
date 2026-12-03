import type { WorkbookConditionalIconIdentity } from "../../presentation/conditional/types";
import type { WorkbookAddress, WorkbookCellResult, WorkbookRange } from "../../model/types";
import type { WorkbookColumnSortOptions, WorkbookFilterColorSource, WorkbookSortOptions } from "../types";

/** Native owner of a saved sort in an ordinary worksheet. */
export type WorkbookWorksheetSortScope = "worksheet" | "filter";

/** Native owner of a saved sort inside a structured table part. */
export type WorkbookStructuredTableSortScope = "table" | "filter";

/** Ordered sort criteria over the exact records, excluding any heading. */
export type WorkbookSortState = { readonly range: WorkbookRange }
  & (Omit<WorkbookSortOptions, "header"> | WorkbookColumnSortOptions);

/** The independent sort states that a worksheet can save. */
export type WorkbookWorksheetSorts = { readonly [Scope in WorkbookWorksheetSortScope]?: WorkbookSortState | undefined };

/** Sort states owned by a structured table or its AutoFilter. */
export type WorkbookStructuredTableSorts = { readonly [Scope in WorkbookStructuredTableSortScope]?: WorkbookSortState | undefined };

/** Reversible changes to the saved criteria on a worksheet. */
export interface WorkbookWorksheetSortChange {
  /** Stable worksheet identity. */
  readonly sheetId: string;
  /** Saved criteria before the edit. */
  readonly before: WorkbookWorksheetSorts | null;
  /** Saved criteria after the edit, or null when removed. */
  readonly after: WorkbookWorksheetSorts | null;
}

/** Applies explicit criteria or runs one previously saved definition again. */
export type WorkbookSortAction =
  | { readonly kind: "apply"; readonly options: WorkbookSortOptions | WorkbookColumnSortOptions; readonly scope?: WorkbookWorksheetSortScope | "table" | undefined }
  | { readonly kind: "reapply"; readonly scope: WorkbookWorksheetSortScope }
  | { readonly kind: "reapplyTable"; readonly tableId: string; readonly scope: WorkbookStructuredTableSortScope };

/** Comparison data owned by one draft or one published workbook revision. */
export interface WorkbookSortReader {
  /** @param index - Band under evaluation. @returns Whether it can take part in the permutation. */
  visible(index: number): boolean;
  /** @param address - Key cell in source coordinates. @returns Published or staged comparison value. */
  result(address: WorkbookAddress): WorkbookCellResult;
  /** @param address - Key cell in source coordinates. @param source - Color channel. @returns Effective sortable paint. */
  paint(address: WorkbookAddress, source: WorkbookFilterColorSource): string | null | undefined;
  /** @param address - Key cell in source coordinates. @returns Effective conditional icon. */
  icon(address: WorkbookAddress): WorkbookConditionalIconIdentity | null | undefined;
}
