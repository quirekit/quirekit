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

/** Gradient placed in paint coordinates. */
export type DrawingResolvedGradient =
  | { readonly kind: "linear"; readonly from: DrawingPaintPoint; readonly to: DrawingPaintPoint; readonly stops: readonly DrawingResolvedGradientStop[] }
  | { readonly kind: "radial"; readonly center: DrawingPaintPoint; readonly radius: number; readonly stops: readonly DrawingResolvedGradientStop[] };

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

/** Paint effects beyond solid color for one drawing path. */
export interface DrawingPaintEffects {
  /** Gradient fill. */
  readonly fillGradient?: DrawingResolvedGradient;
  /** Pattern fill. */
  readonly fillPattern?: DrawingResolvedPattern;
  /** Nested stroke widths painted and cleared alternately. */
  readonly strokeCompound?: readonly number[];
  /** Shape shadow. */
  readonly shadow?: DrawingResolvedShadow;
  /** Distance the shadow can reach beyond the shape's paint. */
  readonly shadowOverflow: number;
}
