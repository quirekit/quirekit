/** One gradient stop of a text fill. */
export interface TextEffectStop {
  /** Position from zero through one. */
  readonly position: number;
  /** `#RRGGBB` color. */
  readonly color: string;
  /** Opacity from zero through one. */
  readonly opacity: number;
}

/** Insets of the first color of a gradient from the edges of the box, as shares of its size. */
export interface TextEffectFocus {
  /** Inset from the left edge. */
  readonly left: number;
  /** Inset from the top edge. */
  readonly top: number;
  /** Inset from the right edge. */
  readonly right: number;
  /** Inset from the bottom edge. */
  readonly bottom: number;
}

/** Preset dash of an outline (`w14:prstDash`). */
export type TextEffectDash = "solid" | "dot" | "sysDot" | "dash" | "sysDash" | "lgDash" | "dashDot" | "sysDashDot" | "lgDashDot" | "lgDashDotDot" | "sysDashDotDot";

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
    /** Where a gradient other than a linear one starts; the middle when absent. */
    readonly focus?: TextEffectFocus;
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
  /** Preset dash; solid when absent. */
  readonly dash?: TextEffectDash;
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

/** Change of some parts of a text effect; absent parts stay as each run has them and null removes one. */
export interface TextEffectChange {
  /** New fill; an opaque color becomes the text color, over which nothing is then drawn. */
  readonly fill?: TextEffectFill | null;
  /** New outline. */
  readonly outline?: TextEffectOutline | null;
  /** New shadow. */
  readonly shadow?: TextEffectShadow | null;
}
