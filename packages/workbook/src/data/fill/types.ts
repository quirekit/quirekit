import type { WorkbookRange, WorkbookValue } from "../../model/types";

/** Direction away from the sample edge of the selected rectangle. */
export type WorkbookFillDirection = "down" | "up" | "right" | "left";

/** Control over repeating source inputs, continuing series, and copying cell styles. */
export type WorkbookFillMode = "series" | "copy" | "formats" | "withoutFormat";

/** Parameters for filling one edge of a rectangular selection from the opposite edge. */
export interface WorkbookFillOptions {
  /** Direction of the fill away from its original samples. */
  readonly direction: WorkbookFillDirection;
  /** Edge size in physical slots, or in listed rows for a vertical fill with rowOffsets. */
  readonly sourceLength: number;
  /** Whether to extend a series, repeat cells, or copy only one part of a cell. */
  readonly mode: WorkbookFillMode;
  /** Whether values or links already present in the destination may be changed. */
  readonly overwrite?: boolean;
  /** Skip filtered, manually hidden and collapsed axes inside both physical bands. Defaults to rejecting gaps. */
  readonly visibleOnly?: boolean;
  /** Additional sorted, zero-based row offsets hidden by the caller's private filter. Requires visibleOnly. */
  readonly skipRowOffsets?: readonly number[];
  /** Distinct visible row offsets in display order within the physical target. Replaces skipRowOffsets. */
  readonly rowOffsets?: readonly number[];
}

/** Identifies the fill that still owns this workbook head. */
export interface WorkbookFillChangeBasis {
  /** New logical identity, preserved if the same request is retried. */
  readonly operationId: string;
  /** Identity of the latest completed fill or mode change. */
  readonly previousOperationId: string;
  /** Revision returned by that operation. */
  readonly baseRevision: number;
}

/** Replacement using patterns from the original samples of a vertical fill. */
export interface WorkbookFillExamplesChoice {
  /** Relearn values from neighboring cells on the same rows. */
  readonly mode: "examples";
  /** Neighboring source columns and the output column, on the dragged rows. */
  readonly reference: WorkbookRange;
  /** Chosen outcome when the same samples support several different results. */
  readonly pattern?: number | undefined;
}

/** One reviewed literal result addressed within the original destination. */
export interface WorkbookFillValue {
  /** Zero-based destination row. */
  readonly row: number;
  /** Zero-based destination column. */
  readonly column: number;
  /** A literal result with the type retained from review. */
  readonly value: WorkbookValue;
}

/** Typed results accepted by the person performing the drag. */
export interface WorkbookFillGeneratedChoice {
  /** Keeps results generated for the original blank destinations. */
  readonly mode: "generated";
  /** Each position appears at most once. */
  readonly values: readonly WorkbookFillValue[];
}

/** One reference or original example sent to the configured model. */
export interface WorkbookAiFillDatum extends WorkbookFillValue {
  /** Whether the value is an authored example at the source of the drag. */
  readonly example: boolean;
}

/** Scoped input for a preview-only model continuation of the original drag. */
export interface WorkbookAiFillInput {
  /** Exact original sample and adjacent reference values. */
  readonly data: readonly WorkbookAiFillDatum[];
  /** Originally empty positions that may receive a result. */
  readonly targets: readonly Pick<WorkbookFillValue, "row" | "column">[];
}

/** An alternative for the current drag, keeping one undo action. */
export type WorkbookFillChoice = { readonly mode: WorkbookFillMode } | WorkbookFillExamplesChoice | WorkbookFillGeneratedChoice;

/** Revises the latest native fill. */
export type WorkbookFillModeChange = WorkbookFillChangeBasis & WorkbookFillChoice;

/** Audited as a single native fill command in the workbook history. */
export interface WorkbookFillIntent {
  /** Original samples and destination combined. */
  readonly target: WorkbookRange;
  /** Original source edge and confirmed overwrite policy. */
  readonly options: WorkbookFillOptions;
  /** Original visible bands omitted cells and cannot accept a rectangular replacement. */
  readonly hasGaps?: boolean;
}

/** Envelopes of the two bands. For reordered rows use layout.reads and layout.writes for exact coverage. */
export interface WorkbookFillRanges {
  /** Cells supplying the starting inputs and style pattern. */
  readonly source: WorkbookRange;
  /** The remaining cells actually written. */
  readonly destination: WorkbookRange;
  /** Whether samples and results read along columns. */
  readonly vertical: boolean;
}

/** Ordered physical coordinates for one bounded fill, independent of the direction of extension. */
export interface WorkbookFillLayout extends WorkbookFillRanges {
  /** Visible sample positions on the axis being filled. */
  readonly samples: readonly number[];
  /** Visible destination positions on the axis being filled. */
  readonly outputs: readonly number[];
  /** Visible indices on the perpendicular axis. */
  readonly lanes: readonly number[];
  /** Disjoint visible sample ranges, excluding gaps. */
  readonly reads: readonly WorkbookRange[];
  /** Exact, disjoint write ranges, excluding samples and gaps. */
  readonly writes: readonly WorkbookRange[];
  /** Whether the bands omit coordinates or cannot be described as ordinary contiguous rectangles. */
  readonly hasGaps: boolean;
  /** @param range - Candidate overlay. @param writesOnly - Ignore the source band.
   * @returns Whether any selected physical cell lies inside the candidate. */
  intersects(range: WorkbookRange, writesOnly?: boolean): boolean;
}
