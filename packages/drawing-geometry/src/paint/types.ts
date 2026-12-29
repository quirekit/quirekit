import type { DrawingTransform } from "../model/types";

/** Point in paint coordinates. */
export interface DrawingPaintPoint {
  /** Horizontal coordinate. */
  readonly x: number;
  /** Vertical coordinate. */
  readonly y: number;
}

/** Drawing frame in paint coordinates. */
export interface DrawingPaintRect extends DrawingPaintPoint {
  /** Frame width. */
  readonly width: number;
  /** Frame height. */
  readonly height: number;
}

/** Gradient color stop with a CSS color. */
export interface DrawingResolvedGradientStop {
  /** Position from zero through one. */
  readonly offset: number;
  /** CSS color including opacity. */
  readonly color: string;
}

/** Piece of a gradient that is no single straight or round one: a polygon with a straight gradient of its own. */
export interface DrawingGradientFacet {
  /** Corners in order. */
  readonly points: readonly DrawingPaintPoint[];
  /** Point painted with offset zero; the same as `to` for a piece in the first color. */
  readonly from: DrawingPaintPoint;
  /** Point painted with offset one. */
  readonly to: DrawingPaintPoint;
}

/** Rotation and reflection of a frame, as far as paint follows them. */
export type DrawingPaintTransform = Pick<DrawingTransform, "rotation" | "flipHorizontal" | "flipVertical">;

/** Where a gradient is placed. */
export interface DrawingGradientPlacement {
  /** Frame in paint coordinates. */
  readonly rect: DrawingPaintRect;
  /** Rotation and reflection of the frame; none when absent. */
  readonly transform?: DrawingPaintTransform | undefined;
  /** Closed outline relative to the frame's top-left corner, which a gradient of type `shape` follows. */
  readonly outline?: readonly DrawingPaintPoint[] | undefined;
  /** How far paint may reach past the frame, as a share of its size. */
  readonly reach?: number | undefined;
}

/** Gradient placed in paint coordinates. */
export type DrawingResolvedGradient =
  | { readonly kind: "linear"; readonly from: DrawingPaintPoint; readonly to: DrawingPaintPoint; readonly stops: readonly DrawingResolvedGradientStop[] }
  | { readonly kind: "radial"; readonly center: DrawingPaintPoint; readonly radius: number; readonly stops: readonly DrawingResolvedGradientStop[] }
  | { readonly kind: "faceted"; readonly facets: readonly DrawingGradientFacet[]; readonly stops: readonly DrawingResolvedGradientStop[] };

/** Two-color bitmap tile anchored at the paint-coordinate origin. */
export interface DrawingResolvedPattern {
  /** Eight rows; the high bit is the leftmost cell. */
  readonly rows: readonly number[];
  /** Cell edge in paint units. */
  readonly cellSize: number;
  /** CSS color of set cells. */
  readonly foreground: string;
  /** CSS color of clear cells. */
  readonly background: string;
}

/** Shadow offset and blur in paint coordinates. */
export interface DrawingResolvedShadow {
  /** CSS color including opacity. */
  readonly color: string;
  /** Blur radius. */
  readonly blur: number;
  /** Horizontal offset. */
  readonly offsetX: number;
  /** Vertical offset. */
  readonly offsetY: number;
}

/** One of the lines side by side that make up a stroke. */
export interface DrawingStrokeLine {
  /** Distance of its middle from the path; positive to the right of the drawing direction, which is inside a clockwise outline. */
  readonly offset: number;
  /** Its width. */
  readonly width: number;
}

/** Paint effects beyond solid color for one drawing path. */
export interface DrawingPaintEffects {
  /** Gradient fill. */
  readonly fillGradient?: DrawingResolvedGradient;
  /** Pattern fill. */
  readonly fillPattern?: DrawingResolvedPattern;
  /** Lines side by side that make up the stroke. */
  readonly strokeCompound?: readonly DrawingStrokeLine[];
  /** Shape shadow. */
  readonly shadow?: DrawingResolvedShadow;
  /** Distance the shadow can reach beyond the shape's paint. */
  readonly shadowOverflow: number;
}
