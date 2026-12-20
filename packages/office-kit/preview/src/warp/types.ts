/** Lookup of zero-based paths with measured missing endpoints for one inner frame in slide pixels. */
export type PptxWarpProfile = (preset: string, width: number, height: number) => readonly number[] | undefined;

/** How a WordArt transform bends text: along a path, or between a top and a bottom curve filling the text area. */
export type PptxWarpShape = {
  /** Zero-based path indices with a measured missing endpoint in this frame. */
  readonly omitLast?: readonly number[];
  /** Original preset including all authored adjustments. */
  readonly source?: import("@quirekit/drawing-geometry").DrawingTextWarp;
} & (
  | {
    readonly kind: "path";
    readonly path: "archUp" | "archDown" | "circle";
    /** Angle in radians, clockwise on screen from the right, the text starts at; the path's default arc without it. */
    readonly start?: number;
    /** Angle in radians the text runs through; negative runs anticlockwise. */
    readonly sweep?: number;
  }
  | {
    /** Cylindrical projection, with the readable half at the top or bottom. */
    readonly kind: "ring";
    /** True when looking into the ring. */
    readonly inside: boolean;
  }
  | {
    readonly kind: "envelope";
    /** Top edge at a horizontal fraction, as a fraction of the text area's height from its top. */
    readonly top: (u: number) => number;
    /** Bottom edge at a horizontal fraction, likewise. */
    readonly bottom: (u: number) => number;
  });

/** Look of one run of WordArt text, resolved for drawing. */
export interface PptxWarpRunStyle {
  /** Font size in pixels. */
  readonly size: number;
  /** CSS font family list. */
  readonly family: string;
  /** Bold. */
  readonly bold: boolean;
  /** Italic. */
  readonly italic: boolean;
  /** SVG fill: a colour or a gradient reference. */
  readonly fill: string;
  /** Decoration changes end a compound fill, even when the color stays the same. */
  readonly decoration?: string;
  /** Outline colour, or null. */
  readonly stroke: string | null;
  /** Outline width in pixels. */
  readonly strokeWidth: number;
  /** Opacity from 0 to 1, from the run colour's alpha. */
  readonly opacity: number;
}

/** One character to draw, with its style and natural advance. */
export interface PptxWarpGlyph {
  /** Character. */
  readonly text: string;
  /** Style. */
  readonly style: PptxWarpRunStyle;
  /** Natural advance in pixels. */
  readonly width: number;
  /** Pair adjustment before this glyph, separate from its natural advance. */
  readonly spacingBefore?: number;
  /** Measured ink above the baseline, if available. */
  readonly inkAscent?: number;
  /** Measured ink below the baseline, if available. */
  readonly inkDescent?: number;
  /** Paragraph alignment along a single track. */
  readonly align?: "start" | "center" | "end";
}

/** A glyph placed on the slide. */
export interface PptxPlacedGlyph {
  /** Linear coefficients about the centered glyph origin, including horizontal shear. */
  readonly matrix?: readonly [number, number, number, number];
  /** The glyph. */
  readonly glyph: PptxWarpGlyph;
  /** Baseline centre, across. */
  readonly x: number;
  /** Baseline centre, down. */
  readonly y: number;
  /** Clockwise rotation in degrees, or the vertical shear angle for a sheared glyph. */
  readonly angle: number;
  /** Whether the glyph uses both boundary directions of an envelope. */
  readonly shear: boolean;
  /** Horizontal scale. */
  readonly scaleX: number;
  /** Vertical scale. */
  readonly scaleY: number;
}

/** A box in slide pixels. */
export interface PptxWarpArea {
  /** Left edge. */
  readonly x: number;
  /** Top edge. */
  readonly y: number;
  /** Width. */
  readonly width: number;
  /** Height. */
  readonly height: number;
}

/** Measures the advance of text in a style, in pixels. */
export type PptxWarpMeasure = (text: string, style: PptxWarpRunStyle) => number;

/** Supports width-only callers and hosts that already measure the ink. */
export type WarpTextMeasure = (text: string, style: PptxWarpRunStyle) => number | import("../text-layout.ts").MeasureResult;

/** Internal placements always include the full matrix. */
export type ProjectedGlyph = PptxPlacedGlyph & Required<Pick<PptxPlacedGlyph, "matrix">>;

/** Gradient definitions the glyphs of one shape share, keyed by their markup. */
export interface PptxWarpGradients {
  /** Markup of each definition. */
  readonly defs: string[];
  /** Id prefix unique to the shape. */
  readonly prefix: string;
}
