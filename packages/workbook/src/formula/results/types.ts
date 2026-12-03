import type { WorkbookAddress, WorkbookCellResult, WorkbookRange, WorkbookValue } from "../../model/types";

/** A formula result that can be saved and published to all members. */
export type WorkbookCachedFormulaResult = { readonly status: "value"; readonly value: WorkbookValue }
  | Extract<WorkbookCellResult, { status: "error" }>
  | { readonly status: "unavailable" };

/** Calculated range owned by the formula at its top-left cell. */
export interface WorkbookFormulaSpill {
  /** The occupied rectangle, including the formula source. A blocked array occupies only its source. */
  readonly range: WorkbookRange;
  /** Output of the remaining cells in row-major order. The source result belongs to the formula entry. */
  readonly values: readonly WorkbookCachedFormulaResult[];
}

/** Stored formula result at its authored address, independent of its formula text. */
export interface WorkbookStoredFormulaResult extends WorkbookAddress {
  /** Output of the published calculation, or no cached value. */
  readonly result: WorkbookCachedFormulaResult;
  /** Additional output when the formula produced a dynamic array. */
  readonly spill?: WorkbookFormulaSpill | undefined;
}

/** Identifies the target and number of formulas in an explicit calculation. */
export interface WorkbookRecalculation {
  /** Target worksheet. Omission means all worksheets, including hidden ones. */
  readonly sheetId?: string | undefined;
  /** Number of authored formulas in the scope. */
  readonly formulaCount: number;
}

/** Retained results before and after an explicit calculation or its invalidation. */
export interface WorkbookFormulaResultsChange {
  /** Values to restore when the history moves backward. */
  readonly before: readonly WorkbookStoredFormulaResult[] | null;
  /** Values to install, or null to resume ordinary automatic calculation. */
  readonly after: readonly WorkbookStoredFormulaResult[] | null;
}

/** Actual output changes of a candidate calculation, shown separately from authored inputs. */
export interface WorkbookFormulaSpillSummary {
  /** Total changed arrays, including removals. */
  readonly count: number;
  /** Bounded projection of the array footprints. */
  readonly sample: readonly {
    /** Occupied range before this candidate, if present. */
    readonly before: WorkbookRange | null;
    /** Occupied range after this candidate, if present. */
    readonly after: WorkbookRange | null;
  }[];
}

/** A reversible change in the basis of pending manual results. */
export interface WorkbookFormulaPendingChange {
  /** Last revision waiting for calculation before this operation, or null when current. */
  readonly before: number | null;
  /** Last revision waiting for calculation after this operation, or null when current. */
  readonly after: number | null;
}
