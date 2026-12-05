import type { WorkbookRange } from "../../../model/types";
import type { WorkbookMergeTablesOptions } from "../types";

/** Merge settings saved with the worksheet generated from them. */
export interface WorkbookMergeRecipe {
  /** Last rectangle written, in current worksheet coordinates. */
  readonly output: WorkbookRange;
  /** Source inputs and the settings used for alignment and projection. */
  readonly options: Omit<WorkbookMergeTablesOptions, "destination">;
}

/** Policy for refreshing the saved merge on the target worksheet. */
export interface WorkbookRemergeOptions {
  /** Confirm writes and clears after reviewing the affected cells. */
  readonly overwrite?: boolean | undefined;
}

/** A published or proposed change of a saved merge's refresh setting. */
export interface WorkbookMergeAutoRefreshChange {
  /** Stable result worksheet identity. */
  readonly sheetId: string;
  /** Earlier automatic refresh setting. */
  readonly before: boolean;
  /** Proposed automatic refresh setting. */
  readonly after: boolean;
}

/** Reversible change to the saved merge attached to a result sheet. */
export interface WorkbookMergeRecipeChange {
  /** Stable worksheet identity of the generated result. */
  readonly sheetId: string;
  /** Previous configuration or null for a newly generated result. */
  readonly before: WorkbookMergeRecipe | null;
  /** Updated configuration or null when the association is removed. */
  readonly after: WorkbookMergeRecipe | null;
}
