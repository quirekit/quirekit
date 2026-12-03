import type { WorkbookPivotGroup } from "../types";
import type { WorkbookPivotNumericResult } from "../calculated/types";

/** Relative calculations applied after summarizing a PivotTable measure. */
export type WorkbookPivotDisplayMode = "percentOfRow" | "percentOfCol" | "percentOfTotal"
  | "percentOfParentRow" | "percentOfParentCol" | "percentOfParent" | "index";

/** One display calculation. The ordinary summary omits this setting. */
export type WorkbookPivotDisplay =
  | { readonly mode: Exclude<WorkbookPivotDisplayMode, "percentOfParent"> }
  | { readonly mode: "percentOfParent"; readonly baseField: number };

/** Lookups for hidden or visible prefixes of one result axis. */
export interface WorkbookPivotDisplayAxis {
  /** All filtered records, even when this total is hidden. */
  readonly grand: WorkbookPivotGroup;
  /** @param group - Visible group. @param depth - Number of grouping items. @returns The available ancestor or the group itself. */
  ancestor(group: WorkbookPivotGroup, depth: number): WorkbookPivotGroup;
}

/** Read a statistic from the same filtered record set with an optional raw subtotal axis. */
export type WorkbookPivotSummaryReader = (row: WorkbookPivotGroup, column: WorkbookPivotGroup,
  measure: number, rawAxis?: "row" | "column") => WorkbookPivotNumericResult;
