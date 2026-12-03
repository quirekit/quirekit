import type { WorkbookWorksheetPrintLayout } from "../print/types";
import type { WorkbookNamedSheetView } from "./named/types";

/** Consecutive rows and columns pinned from the worksheet origin. */
export interface WorkbookFrozenPanes {
  /** Number of leading rows to keep visible. */
  readonly rows: number;
  /** Number of leading columns to keep visible. */
  readonly columns: number;
}

/** Saved first visible coordinate of a worksheet's scrolling body. */
export interface WorkbookViewAnchor {
  /** Zero-based worksheet row. */
  readonly row: number;
  /** Zero-based worksheet column. */
  readonly column: number;
}

/** Saved screen and print settings of one worksheet. */
export interface WorkbookWorksheetView {
  /** Worksheet-origin boundary from which the scrolling body begins. */
  readonly freeze: WorkbookFrozenPanes;
  /** Whether ordinary gridlines are visible. */
  readonly showGridlines: boolean;
  /** Whether both row and column headings are visible. */
  readonly showHeadings: boolean;
  /** Magnification as an integral percent from 10 to 400. */
  readonly zoomPercent: number;
  /** Saved body position, when different from the first unfrozen cell. */
  readonly scrollAnchor?: WorkbookViewAnchor | undefined;
  /** Workbook raster repeated below the cells of the normal worksheet view. */
  readonly backgroundAssetId?: string | undefined;
  /** Named filter definitions shared across workbook readers. */
  readonly namedViews?: readonly WorkbookNamedSheetView[] | undefined;
  /** Page layout independent of the interactive worksheet viewport. */
  readonly printLayout?: WorkbookWorksheetPrintLayout | undefined;
}

/** Authored view settings. Browsing and saved source positions have distinct lifecycles. */
export type WorkbookWorksheetViewPatch = Partial<Omit<WorkbookWorksheetView, "scrollAnchor" | "printLayout" | "namedViews">>;

/** Exact reversible state of a worksheet view. */
export interface WorkbookWorksheetViewChange {
  /** Stable identity of the worksheet. */
  readonly sheetId: string;
  /** View before publishing this edit. */
  readonly before: WorkbookWorksheetView;
  /** View after publishing this edit. */
  readonly after: WorkbookWorksheetView;
}
