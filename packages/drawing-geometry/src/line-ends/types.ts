import type { DrawingLineEnd, DrawingShapePoint, DrawingShapeSegment } from "../model/types";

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

/** Appearance and local geometry of one directed connector path. */
export interface DrawingLinePathOptions {
  /** Current stroke width in local CSS pixels. */
  readonly strokeWidth: number;
  /** Preset geometry guide values. */
  readonly adjustments?: Readonly<Record<string, number>> | undefined;
  /** Mirror the source path across the vertical axis through its center. */
  readonly flipHorizontal?: boolean | undefined;
  /** Mirror the source path across the horizontal axis through its center. */
  readonly flipVertical?: boolean | undefined;
  /** Marker at the start of the path. */
  readonly headEnd?: DrawingLineEnd | undefined;
  /** Marker at the end of the path. */
  readonly tailEnd?: DrawingLineEnd | undefined;
}

/** Evaluated, stroke-ready path in coordinates relative to the unrotated frame. */
export interface ResolvedDrawingLinePath {
  /** Main stroke with overlaps shortened when needed. */
  readonly segments: readonly DrawingShapeSegment[];
  /** Resolved arrowheads and other endpoint paint. */
  readonly markers: readonly DrawingLineEndMarker[];
  /** Conservative ink bounds including stroke and terminal markers. */
  readonly bounds: DrawingLineEndMarker["bounds"];
}
