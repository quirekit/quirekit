import type { WorkbookAxisSpan, WorkbookAxisSplice } from "../../structure/types";
import type { WorkbookWorksheetOutline } from "../outline/types";

/** Row or column coordinates independent of the viewport. */
export type WorkbookDimensionAxis = WorkbookAxisSplice["axis"];

/** Physical positions included by a visible grid selection, before personal row ordering. */
export interface WorkbookVisibleCellBands {
  /** Disjoint visible row intervals in ascending order. */
  readonly rows: readonly WorkbookAxisSpan[];
  /** Disjoint visible column intervals in ascending order. */
  readonly columns: readonly WorkbookAxisSpan[];
}

/** Explicit dimension attributes layered over the retained file layout. */
export interface WorkbookDimensionPatch {
  /** Row height in points or column width in SpreadsheetML character units. */
  readonly size?: number | undefined;
  /** Manual visibility. An explicit false overrides an imported hidden flag. */
  readonly hidden?: boolean | undefined;
}

/** One closed interval where the same overrides apply. */
export interface WorkbookDimensionSpan extends WorkbookAxisSpan, WorkbookDimensionPatch {}

/** Sorted disjoint dimension overrides in the worksheet checkpoint's coordinates. */
export interface WorkbookWorksheetDimensions {
  /** Explicit row properties. */
  readonly rows: readonly WorkbookDimensionSpan[];
  /** Explicit column properties. */
  readonly columns: readonly WorkbookDimensionSpan[];
  /** Native outlines are independent of the explicit sizes and manual hidden flags. */
  readonly outline?: WorkbookWorksheetOutline | undefined;
}

/** Reversible dimension change at the same revision as the cell inputs. */
export interface WorkbookWorksheetDimensionChange {
  /** Owning worksheet. */
  readonly sheetId: string;
  /** Authored dimension overrides before the edit. */
  readonly before: WorkbookWorksheetDimensions;
  /** Authored dimension overrides after the edit. */
  readonly after: WorkbookWorksheetDimensions;
}

/** Resolved size and manual visibility for an individual row or column. */
export interface WorkbookAxisDimension {
  /** Available native-unit size of the axis, or the renderer's default if omitted. */
  readonly size?: number | undefined;
  /** Whether the row can grow beyond its baseline to fit its displayed content. */
  readonly autoHeight?: true | undefined;
  /** Whether the row or column is manually hidden. */
  readonly hidden: boolean;
}
