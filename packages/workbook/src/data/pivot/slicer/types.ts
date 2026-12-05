import type { WorkbookDrawingAnchor } from "../../../presentation/types";

/** An interactive worksheet frame that presents a PivotTable slicer's members. */
export interface WorkbookPivotSlicerView {
  /** Stable view identity, distinct from the shared selection. */
  readonly id: string;
  /** User-facing title, or the current source caption when omitted. */
  readonly caption?: string | undefined;
  /** Logical worksheet coordinates of both frame corners. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Number of member columns in the frame. */
  readonly columns?: number | undefined;
  /** Native member row height in worksheet CSS pixels. */
  readonly rowHeight?: number | undefined;
}

/** A source member selection shared by one or more reports and views. */
export interface WorkbookPivotSlicer {
  /** Stable cache identity. */
  readonly id: string;
  /** Zero-based source column. */
  readonly field: number;
  /** The first report stores the slicer. All listed reports share its member filter. */
  readonly reports: readonly string[];
  /** Worksheet views of this selection. */
  readonly views: readonly WorkbookPivotSlicerView[];
}
