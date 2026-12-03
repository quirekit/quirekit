import type { WorkbookPivotFieldSort, WorkbookPivotMemberFilter } from "@quirekit/workbook";

/** Axis field preferences expressed in the native cache's coordinates. */
export interface XlsxPivotFieldPreferences {
  /** Label or measure order. */
  readonly sort?: WorkbookPivotFieldSort | undefined;
  /** Shared item references governed by the field's manual selection. */
  readonly members?: { readonly mode: WorkbookPivotMemberFilter["mode"]; readonly ordinals: readonly number[] } | undefined;
  /** Whether the definition marks this field as using a measure filter. */
  readonly measureFilter?: boolean | undefined;
}

/** Comparison expressed as one native customFilter. */
export interface XlsxPivotComparison {
  /** Native comparison operator. */
  readonly operator: string;
  /** Stored comparison operand. */
  readonly val: string;
}
