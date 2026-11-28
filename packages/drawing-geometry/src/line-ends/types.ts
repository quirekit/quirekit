import type { DrawingShapePoint, DrawingShapeSegment } from "../model/types";

/** Geometry of one resolved line-end marker in paint coordinates. */
export interface ResolvedDrawingLineEnd {
  /** Marker outline, starting with a move. */
  readonly segments: readonly DrawingShapeSegment[];
  /** Whether the marker is painted by filling (closed shapes) or stroking (open arrow). */
  readonly paint: "fill" | "stroke";
  /** Distance the main line should end short of the tip so its end face stays inside the marker. */
  readonly inset: number;
}

/** Placement of a marker on its line. */
export interface DrawingLineEndPlacement {
  /** Path endpoint the marker belongs to. */
  readonly tip: DrawingShapePoint;
  /** Unit direction pointing out of the line at the tip. */
  readonly direction: DrawingShapePoint;
  /** Line stroke width in the same units. */
  readonly lineWidth: number;
  /** Width of two points in the same units; markers never size below it. */
  readonly minimumLineWidth: number;
}

/** A marker ready to paint over its line. */
export interface DrawingLineEndMarker {
  /** Which end of the line it belongs to. */
  readonly end: "head" | "tail";
  /** Marker outline in paint coordinates. */
  readonly segments: readonly DrawingShapeSegment[];
  /** Whether the marker is filled or stroked with the line's paint. */
  readonly paint: "fill" | "stroke";
  /** Conservative paint bounds. */
  readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}
