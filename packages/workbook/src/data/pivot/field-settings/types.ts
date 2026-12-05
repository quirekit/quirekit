import type { WorkbookPivotAxisFieldRef } from "../hierarchy/types";
import type { WorkbookPivotValue } from "../types";

/** Case-insensitive comparison operators on displayed member captions. */
export type WorkbookPivotLabelOperator = "equal" | "notEqual" | "beginsWith" | "notBeginsWith" | "endsWith" | "notEndsWith"
  | "contains" | "notContains" | "greaterThan" | "greaterThanOrEqual" | "lessThan" | "lessThanOrEqual" | "between" | "notBetween";

/** Member selection keeps the value type and a stable default for newly refreshed items. */
export interface WorkbookPivotMemberFilter {
  /** Discriminator for manual selection. */
  readonly kind: "members";
  /** An inclusion list opts in only the named items. An exclusion list opts in new items. */
  readonly mode: "include" | "exclude";
  /** Typed members of the projected field. */
  readonly items: readonly WorkbookPivotValue[];
}

/** A comparison of the displayed caption of each member on the field. */
export interface WorkbookPivotLabelFilter {
  /** Discriminator for caption comparisons. */
  readonly kind: "label";
  /** Comparison to apply to the caption. */
  readonly operator: WorkbookPivotLabelOperator;
  /** Operand, or the inclusive lower bound of a range. */
  readonly first: string;
  /** Inclusive upper bound when using a range. */
  readonly second?: string | undefined;
}

/** Comparisons applied to the unformatted, typed summary. */
export type WorkbookPivotValueOperator = "equal" | "notEqual" | "greaterThan" | "greaterThanOrEqual" | "lessThan"
  | "lessThanOrEqual" | "between" | "notBetween";

/** A comparison of the selected raw aggregation in each sibling group. */
export interface WorkbookPivotValueFilter {
  /** Discriminator for a comparison of measure values. */
  readonly kind: "value";
  /** Zero-based position in the report's values area. */
  readonly measure: number;
  /** Comparison to apply to each group's summary. */
  readonly operator: WorkbookPivotValueOperator;
  /** Comparison operand, or inclusive lower bound. */
  readonly first: number;
  /** Inclusive upper bound for a range comparison. */
  readonly second?: number | undefined;
}

/** Units supported by a PivotTable's top or bottom selection. */
export type WorkbookPivotRankUnit = "items" | "percent" | "sum";

/** A top or bottom selection based on a single unformatted aggregation. */
export interface WorkbookPivotRankFilter {
  /** Discriminator for ranking groups. */
  readonly kind: "rank";
  /** Zero-based position in the report's values area. */
  readonly measure: number;
  /** Rank from greatest or least. */
  readonly order: "top" | "bottom";
  /** Measure the limit as a count, cumulative percentage or cumulative amount. */
  readonly unit: WorkbookPivotRankUnit;
  /** Positive limit for the selected unit. */
  readonly count: number;
}

/** A rule evaluated in order after the member and caption filters. */
export type WorkbookPivotMeasureFilter = WorkbookPivotValueFilter | WorkbookPivotRankFilter;

/** At most one filter per field. A field outside the report axes only supports typed member choices. */
export type WorkbookPivotFieldFilter = WorkbookPivotMemberFilter | WorkbookPivotLabelFilter | WorkbookPivotMeasureFilter;

/** Explicit order within each parent group on the field's axis. */
export type WorkbookPivotSortDirection = "asc" | "desc";

/** Order by the raw summary of one value field across the opposite axis. */
export interface WorkbookPivotMeasureSort {
  /** Ascending or descending summary order. */
  readonly direction: WorkbookPivotSortDirection;
  /** Zero-based position in the report's values area. */
  readonly measure: number;
}

/** The bare direction sorts by label. A criterion selects a summary instead. */
export type WorkbookPivotFieldSort = WorkbookPivotSortDirection | WorkbookPivotMeasureSort;

/** Independent filter and sort for one dimension of a published PivotTable. */
export interface WorkbookPivotFieldSettings extends WorkbookPivotAxisFieldRef {
  /** Active member, caption or measured filter, when set. */
  readonly filter?: WorkbookPivotFieldFilter | undefined;
  /** Label or summary order. Absence preserves the original member order. */
  readonly sort?: WorkbookPivotFieldSort | undefined;
}

/** Property patch for an existing dimension. Null clears a setting and omission leaves it as it was. */
export interface WorkbookPivotFieldChange extends WorkbookPivotAxisFieldRef {
  /** Replacement filter, or null to clear it. */
  readonly filter?: WorkbookPivotFieldFilter | null | undefined;
  /** Replacement sort, or null to restore the original order. */
  readonly sort?: WorkbookPivotFieldSort | null | undefined;
}

/** One selectable dimension represented by a worksheet header button. */
export interface WorkbookPivotHeadingField extends WorkbookPivotAxisFieldRef {
  /** Local label for the source or generated field. */
  readonly caption: string;
}

/** Stable worksheet placement of a control that opens one or more dimension settings. */
export interface WorkbookPivotFieldHeading {
  /** Worksheet row of its caption. */
  readonly row: number;
  /** Worksheet column of its caption. */
  readonly column: number;
  /** Fields that share the caption in this display form. */
  readonly fields: readonly WorkbookPivotHeadingField[];
  /** Whether any represented field actively filters the report. */
  readonly filtered: boolean;
}

/** An original cached source row. */
export type WorkbookPivotRecord = readonly WorkbookPivotValue[];

/** Resolve a raw or generated native axis item. */
export type WorkbookPivotMemberReader = (record: WorkbookPivotRecord, field: number) => WorkbookPivotValue;

/** A raw summary used only for comparing groups. */
export interface WorkbookPivotMeasureScore {
  /** Key of the immediate parent, shared by all siblings. */
  readonly parent: string;
  /** Numeric summary, or null when this group has no numeric result. */
  readonly value: number | null;
}

/** Raw summary lookup by dimension and typed grouping prefix. */
export type WorkbookPivotMeasureScores = ReadonlyMap<number, ReadonlyMap<string, WorkbookPivotMeasureScore>>;
