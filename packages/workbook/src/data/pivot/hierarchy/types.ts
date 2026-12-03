import type { WorkbookAddress } from "../../../model/types";
import type { WorkbookPivotDateUnit } from "../calendar/types";
import type { WorkbookPivotValue } from "../types";

/** Stable reference to a dimension even if derived fields change their native positions. */
export interface WorkbookPivotAxisFieldRef {
  /** Zero-based column of the source field. */
  readonly field: number;
  /** Derived calendar level or named group field, when applicable. */
  readonly level?: WorkbookPivotDateUnit | "members" | undefined;
  /** One-based custom grouping level. Omit for the first level or a non-member field. */
  readonly memberLevel?: number | undefined;
}

/** Members of a dimension whose detail groups are closed. */
export interface WorkbookPivotCollapsedItems extends WorkbookPivotAxisFieldRef {
  /** Typed members with native shared-item identity. */
  readonly items: readonly WorkbookPivotValue[];
}

/** An expansion intent from the grid, the SDK or the assistant. */
export interface WorkbookPivotExpansion extends WorkbookPivotAxisFieldRef {
  /** Exact dimension member. Omission addresses the whole field. */
  readonly item?: WorkbookPivotValue | undefined;
  /** Whether the requested member or field should show its details. */
  readonly expanded: boolean;
}

/** The worksheet label that owns an expansion action. */
export interface WorkbookPivotExpansionPoint extends WorkbookAddress, WorkbookPivotAxisFieldRef {
  /** Grouping axis of the label. */
  readonly axis: "row" | "column";
  /** Exact typed member represented by the label. */
  readonly item: WorkbookPivotValue;
  /** Whether child items are currently visible. */
  readonly expanded: boolean;
  /** First occurrence of this label within its display group. */
  readonly first: boolean;
}
