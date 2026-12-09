/** One gradient stop of a text fill. */
export interface TextEffectStop {
  /** Position from zero through one. */
  readonly position: number;
  /** `#RRGGBB` color. */
  readonly color: string;
  /** Opacity from zero through one. */
  readonly opacity: number;
}

/** Glyph fill of a Word text effect. */
export type TextEffectFill =
  | {
    /** Glyphs are not filled. */
    readonly type: "none";
  }
  | {
    /** Solid fill. */
    readonly type: "solid";
    /** `#RRGGBB` color. */
    readonly color: string;
    /** Opacity from zero through one. */
    readonly opacity: number;
  }
  | {
    /** Gradient fill. */
    readonly type: "gradient";
    /** Linear axis or path gradient shape. */
    readonly path: "linear" | "circle" | "rect" | "shape";
    /** Linear angle in degrees, clockwise from left-to-right. */
    readonly angle: number;
    /** Whether the linear angle scales with the box. */
    readonly scaled: boolean;
    /** Stops by position. */
    readonly stops: readonly TextEffectStop[];
  };

/** Glyph outline of a Word text effect. */
export interface TextEffectOutline {
  /** Line width in points. */
  readonly width: number;
  /** `#RRGGBB` color, or null for an outline without fill. */
  readonly color: string | null;
  /** Opacity from zero through one. */
  readonly opacity: number;
}

/** Outer shadow of a Word text effect. */
export interface TextEffectShadow {
  /** `#RRGGBB` color. */
  readonly color: string;
  /** Opacity from zero through one. */
  readonly opacity: number;
  /** Blur radius in points. */
  readonly blur: number;
  /** Offset distance in points. */
  readonly distance: number;
  /** Offset direction in degrees clockwise from the right. */
  readonly direction: number;
}

/** Word 2010 text effect (`w14:textFill`, `w14:textOutline`, `w14:shadow`) on a run. */
export interface TextEffect {
  /** Glyph fill. */
  readonly fill?: TextEffectFill;
  /** Glyph outline. */
  readonly outline?: TextEffectOutline;
  /** Outer shadow. */
  readonly shadow?: TextEffectShadow;
}
