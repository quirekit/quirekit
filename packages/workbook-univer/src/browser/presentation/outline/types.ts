import type { WorkbookDimensionAxis, WorkbookOutlineGroup } from "@quirekit/workbook";

/** One visible fragment of an outline group in the grid host's CSS pixels. */
export interface WorkbookGridOutlineFragment {
  /** Group in worksheet coordinates. */
  readonly group: WorkbookOutlineGroup;
  /** Current fixed or scrollable heading fragment. */
  readonly pane: number;
  /** Leading edge of the detail guide, or undefined for a fully clipped guide. */
  readonly start?: number;
  /** Trailing edge of the detail guide, or undefined for a fully clipped guide. */
  readonly end?: number;
  /** Summary control center, if visible in this fragment. */
  readonly marker?: number;
}

/** One axis of the workbench's accessible outline. */
export interface WorkbookGridOutlineAxis {
  /** Whether the fragments follow rows or columns. */
  readonly axis: WorkbookDimensionAxis;
  /** Space reserved outside the canvas for this axis. */
  readonly thickness: number;
  /** Number of available display levels including the summaries-only level. */
  readonly levels: number;
  /** Display level when the current fold state exactly matches it. */
  readonly currentLevel?: number | undefined;
  /** Groups with visible details or controls. */
  readonly fragments: readonly WorkbookGridOutlineFragment[];
}

/** Outline geometry supplied for the current worksheet. */
export interface WorkbookGridOutlineProjection {
  /** Stable ID of the worksheet displayed in the canvas. */
  readonly sheetId: string;
  /** Row gutters and controls. */
  readonly row?: WorkbookGridOutlineAxis | undefined;
  /** Column gutters and controls. */
  readonly column?: WorkbookGridOutlineAxis | undefined;
}
