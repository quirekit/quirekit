import type { WorkbookChart, WorkbookFloatingPicture, WorkbookFloatingShape } from "@quirekit/workbook";
import type { XlsxSlicerDrawingPart, XlsxSlicerFrame } from "./slicer/types";

/** Native part and frame identities for a chart mapped to the workbook model. */
export interface XlsxChartPart {
  /** Chart definition decoded from its native structures. */
  readonly chart: WorkbookChart;
  /** Internal package member holding the chart. */
  readonly path: string;
  /** Relationship in the drawing referring to the chart part. */
  readonly relationshipId: string;
  /** Non-visual numeric identity local to the drawing. */
  readonly frameId: number;
  /** Name retained in the editing application's object list. */
  readonly frameName: string;
}

/** A floating picture and its local image relationship. */
export interface XlsxPicturePart {
  /** Editable picture definition. */
  readonly picture: WorkbookFloatingPicture;
  /** Local raster part, potentially shared by other drawings. */
  readonly path: string;
  /** Drawing relationship for the asset. */
  readonly relationshipId: string;
  /** Non-visual numeric identity local to this drawing. */
  readonly frameId: number;
}

/** Native frame for a standard shape or text box. */
export interface XlsxShapePart {
  /** Editable shape with local worksheet coordinates. */
  readonly shape: WorkbookFloatingShape;
  /** Non-visual numeric identity local to this drawing. */
  readonly frameId: number;
}

/** One exclusively owned drawing with editable objects. */
export interface XlsxDrawingGraph {
  /** Worksheet part that references the drawing. */
  readonly worksheetPath: string;
  /** Drawing part referenced from the worksheet. */
  readonly drawingPath: string;
  /** Relationship in the worksheet referring to the drawing. */
  readonly relationshipId: string;
  /** Chart frames in paint order. */
  readonly parts: readonly XlsxChartPart[];
  /** Images associated with the same drawing. */
  readonly pictures: readonly XlsxPicturePart[];
  /** Shapes and text boxes in native order. */
  readonly shapes: readonly XlsxShapePart[];
  /** Drawing-local numeric IDs of the native groups retained in the workbook model. */
  readonly groupFrames?: ReadonlyMap<string, number>;
  /** Registered slicer view references anchored among the native drawing objects. */
  readonly slicers: readonly XlsxSlicerFrame[];
}

/** Native frames which can be serialized together in one drawing. */
export type XlsxDrawingFrame = XlsxChartPart | XlsxPicturePart | XlsxShapePart | XlsxSlicerDrawingPart;
