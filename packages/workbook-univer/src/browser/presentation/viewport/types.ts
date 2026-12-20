import type { Scene } from "@univerjs/preset-sheets-core";
import type { WorkbookPivotExpansionPoint, WorkbookPivotHeadingField, WorkbookPivotSlicer, WorkbookPivotSlicerView, WorkbookPivotTable, WorkbookRange } from "@quirekit/workbook";
import type { UniverGridWorksheet, WorkbookGridCellAnchor, WorkbookGridRectangle } from "../../types";
import type { readGridViewportProjection } from "./coordinates";

/** A visible filter button in its owning worksheet cell. */
export interface WorkbookGridFilterHeaderColumn extends WorkbookGridCellAnchor {
  /** This column currently contributes a condition to the filter. */
  readonly filtered: boolean;
  /** The filter is read-only metadata of an imported table. */
  readonly sourceTable?: true | undefined;
}

/** Clipped filter buttons supplied to the host in worksheet column order. */
export interface WorkbookGridFilterHeaderProjection {
  /** Range of the first visible filter group, with its header in the first row. */
  readonly range: WorkbookRange;
  /** Visible cells across worksheet and source table filters whose trailing edge can own a button. */
  readonly columns: readonly WorkbookGridFilterHeaderColumn[];
}

/** Grid projection of one PivotTable expand or collapse button. */
export interface WorkbookGridPivotButton extends WorkbookGridRectangle {
  /** Stable identity of the report that owns the label. */
  readonly pivotId: string;
  /** Published label and exact field member. */
  readonly cell: WorkbookPivotExpansionPoint;
}

/** Visible filter and sort affordance in a PivotTable heading. */
export interface WorkbookGridPivotFieldHeader extends WorkbookGridCellAnchor {
  /** Native report identity. */
  readonly pivotId: string;
  /** Stable dimensions represented by this heading. */
  readonly fields: readonly WorkbookPivotHeadingField[];
  /** Whether its icon should indicate an active filter. */
  readonly filtered: boolean;
}

/** One committed slicer view and the report supplying its cache. */
export interface WorkbookGridPivotSlicerSource {
  /** Primary report with a refreshed source cache. */
  readonly table: WorkbookPivotTable;
  /** Shared member selection and report connections. */
  readonly group: WorkbookPivotSlicer;
  /** Logical frame on the projected worksheet. */
  readonly view: WorkbookPivotSlicerView;
}

/** Interactive slicer layer geometry expressed in grid host CSS pixels. */
export interface WorkbookGridPivotSlicer extends WorkbookGridPivotSlicerSource {
  /** Full control bounds, before clipping to the viewport. */
  readonly frame: WorkbookGridRectangle;
  /** Visible portion of the control within the owning sheet pane. */
  readonly visible: WorkbookGridRectangle;
}

/** Display-only worksheet effects requested by the host. */
export interface WorkbookGridReadingEffects {
  /** Apply the reading tint to the visible worksheet body. */
  readonly comfort: boolean;
  /** Mark the workbook's even-numbered rows. */
  readonly bands: boolean;
  /** Emphasize the primary cell's row and column. */
  readonly highlight: boolean;
}

/** Host-relative CSS rectangles, clipped to the native sheet panes. */
export interface WorkbookGridReadingProjection {
  /** Non-overlapping visible sheet bounds. */
  readonly comfort: readonly WorkbookGridRectangle[];
  /** Visible fragments of alternating rows. */
  readonly bands: readonly WorkbookGridRectangle[];
  /** Row and column fragments with the intersection included once. */
  readonly highlight: readonly WorkbookGridRectangle[];
}

/** One native geometry sample shared by worksheet overlays. */
export interface GridViewportFrame {
  /** Worksheet whose coordinates belong to this projection. */
  readonly sheet: UniverGridWorksheet;
  /** Render scene that owns worksheet panes and their scroll positions. */
  readonly scene: Scene;
  /** Native surface in CSS canvas pixels. */
  readonly canvas: HTMLCanvasElement;
  /** Clip and convert worksheet coordinates to host CSS pixels. */
  readonly clip: NonNullable<ReturnType<typeof readGridViewportProjection>>;
}

/** Origin of the scrolling pane expressed in worksheet coordinates. */
export interface GridScrollAnchor {
  /** Clipped body row, or the freeze boundary at zero scroll. */
  readonly row: number;
  /** Clipped body column, or the freeze boundary at zero scroll. */
  readonly column: number;
  /** Vertical clipping inside the row in unscaled worksheet pixels. */
  readonly rowOffset?: number;
  /** Horizontal clipping inside the column in unscaled worksheet pixels. */
  readonly columnOffset?: number;
}
