import type { WorkbookDimensionAxis, WorkbookRange } from "@quirekit/workbook";

/** Imported geometry before workbook overrides, with sizes in unscaled sheet pixels. */
export interface GridBaseAxisSizes {
  /** Individual row heights declared in the source. */
  readonly rowHeights: Readonly<Record<number, number>>;
  /** Positions whose source heights may change with content. */
  readonly automaticRows: ReadonlySet<number>;
  /** Manually hidden source rows, excluding filters and outline folds. */
  readonly hiddenRows: ReadonlySet<number>;
  /** Manually hidden source columns, excluding outline folds. */
  readonly hiddenColumns: ReadonlySet<number>;
  /** Individually sized columns. */
  readonly columnWidths: Readonly<Record<number, number>>;
}

/** Work pending for an initialized worksheet's automatic row heights. */
export interface GridAutoHeightWork {
  /** Specific rows with changed inputs, formats or sizes. */
  readonly dirty: Set<number>;
  /** Column widths or visibility changed since the last sparse traversal was scheduled. */
  readonly columns: Set<number>;
  /** Traversal from the first visit or latest change in column geometry. */
  scan?: GridAutoHeightScan | undefined;
}

/** Bounded traversal of a worksheet's populated rows. */
export interface GridAutoHeightScan {
  /** Cursor over logical indexes in the sparse worksheet matrix. */
  readonly rows: Iterator<string>;
  /** Affected columns, or undefined to cover the entire imported sheet. */
  readonly columns?: ReadonlySet<number> | undefined;
}

/** Visible edge of a row or column heading. */
export interface GridHeadingBoundary {
  /** Axis being resized. */
  readonly axis: WorkbookDimensionAxis;
  /** Logical worksheet position immediately before this edge. */
  readonly index: number;
  /** Boundary coordinate in scaled canvas CSS pixels. */
  readonly edge: number;
  /** Logical width or height before the drag. */
  readonly pixels: number;
  /** Scene scale along this axis. */
  readonly scale: number;
  /** Native canvas receiving the pointer. */
  readonly canvas: HTMLCanvasElement;
}

/** Heading and workbook state captured for one pointer. */
export interface GridResizeGesture extends GridHeadingBoundary {
  /** Pointer that may finish the gesture. */
  readonly pointerId: number;
  /** Captured worksheet selection or the single hit heading. */
  readonly targets: readonly WorkbookRange[];
  /** Committed revision when the gesture began. */
  readonly revision: number;
  /** Browser client position at start along this axis. */
  readonly origin: number;
  /** Conversion from worksheet to browser client CSS pixels. */
  readonly clientScale: number;
  /** Conversion from worksheet to host-local pixels. */
  readonly hostScale: number;
  /** Edge at the start of the gesture in host-local pixels. */
  readonly hostEdge: number;
}
