/** DrawingML preset text warp (`a:prstTxWarp`) of a drawing's text body. */
export interface QuireTextWarp {
  /** Preset name, such as `textArchUp` or `textWave1`; `textNoShape` keeps text straight. */
  readonly preset: string;
  /** Preset adjust values by guide name, in DrawingML units. */
  readonly adjustments?: Readonly<Record<string, number>> | undefined;
}

/** How a text warp bends lines inside the text area. */
export type QuireTextWarpShape =
  | {
    /** Lines run along an ellipse inscribed in the area. */
    readonly kind: "path";
    /** Start angle in radians, clockwise on screen from the right. */
    readonly start: number;
    /** Angle in radians the text runs through; negative runs anticlockwise. */
    readonly sweep: number;
  }
  | {
    /** Lines fill the band between a top and a bottom curve. */
    readonly kind: "envelope";
    /** Top edge at a horizontal fraction, as a fraction of the area height. */
    readonly top: (u: number) => number;
    /** Bottom edge at a horizontal fraction, as a fraction of the area height. */
    readonly bottom: (u: number) => number;
  };

/** One glyph to place, measured on its straight line. */
export interface QuireWarpGlyph {
  /** Line the glyph belongs to, counted from the top. */
  readonly line: number;
  /** Straight advance width. */
  readonly width: number;
  /** Font size in CSS pixels. */
  readonly size: number;
}

/** Where a warped glyph paints: its baseline center and local turn and scale. */
export interface QuirePlacedWarpGlyph {
  /** Baseline center x. */
  readonly x: number;
  /** Baseline center y. */
  readonly y: number;
  /** Turn in radians. */
  readonly angle: number;
  /** Whether the turn shears vertical strokes upright instead of rotating them. */
  readonly shear: boolean;
  /** Horizontal scale. */
  readonly scaleX: number;
  /** Vertical scale. */
  readonly scaleY: number;
}
