import type { WorkbookDrawingAnchor, WorkbookPivotSlicerView } from "@quirekit/workbook";

/** Native graphical attachment to a separately registered slicer view. */
export interface XlsxSlicerFrame {
  /** Persistent worksheet view identifier. */
  readonly id: string;
  /** Case-insensitive workbook name used in the native slicer part. */
  readonly name: string;
  /** Drawing-relative numeric shape identity. */
  readonly frameId: number;
  /** Position among the worksheet's other drawings. */
  readonly order: number;
  /** Original worksheet markers with CSS pixel offsets. */
  readonly anchor: WorkbookDrawingAnchor;
}

/** Slicer frame with a label for clients that only support ordinary shapes. */
export interface XlsxSlicerDrawingPart {
  /** Native frame references and placement. */
  readonly slicer: XlsxSlicerFrame;
  /** Display title for the compatibility shape. */
  readonly caption: string;
}

/** Published view and effective title needed for its DrawingML representation. */
export interface XlsxSlicerDrawingSource {
  /** Cell anchor and view identity. */
  readonly view: WorkbookPivotSlicerView;
  /** Title for clients that fall back to a regular shape. */
  readonly caption: string;
}
