import type { DrawingDashPreset, DrawingGradient, DrawingPatternFill, DrawingShadow } from "@quirekit/drawing-geometry";

/** Language of the labels. */
export type PaintLocale = "zh-CN" | "en";

/** How an area is filled. */
export type PaintFill =
  | {
    /** Not filled. */
    readonly kind: "none";
  }
  | {
    /** One color. */
    readonly kind: "solid";
    /** `#RRGGBB` color. */
    readonly color: string;
    /** Opacity from zero through one. */
    readonly opacity: number;
  }
  | {
    /** Colors passing into each other. */
    readonly kind: "gradient";
    /** The gradient. */
    readonly gradient: DrawingGradient;
  }
  | {
    /** Two-color bitmap pattern. */
    readonly kind: "pattern";
    /** The pattern. */
    readonly pattern: DrawingPatternFill;
  };

/** Kind of a fill. */
export type PaintFillKind = PaintFill["kind"];

/** Type of a gradient. */
export type PaintGradientType = DrawingGradient["type"];

/** Compound line style. */
export type PaintCompound = "sng" | "dbl" | "thickThin" | "thinThick" | "tri";

/** Line around an area. */
export interface PaintOutline {
  /** `#RRGGBB` color. */
  readonly color: string;
  /** Opacity from zero through one. */
  readonly opacity: number;
  /** Width in points. */
  readonly width: number;
  /** Preset dash. */
  readonly dash: DrawingDashPreset;
  /** Compound style; absent where the host has none. */
  readonly compound?: PaintCompound;
}

/** Shadow with its blur and distance in points. */
export type PaintShadow = DrawingShadow;

/** What a fill may be set to. */
export interface PaintFillOptions {
  /** Kinds offered, in order. */
  readonly kinds: readonly PaintFillKind[];
  /** Accent colors of the document's theme as `#RRGGBB`, from which presets are made. */
  readonly theme: readonly string[];
  /** Whether a gradient may stay put while its shape turns. */
  readonly rotates?: boolean;
}

/** Choice shown as a small picture. */
export interface PaintChoice<Value> {
  /** Stable key of the choice. */
  readonly value: string;
  /** Name of the choice. */
  readonly label: string;
  /** CSS `background-image` that shows it. */
  readonly image: string;
  /** What choosing it sets. */
  readonly result: Value;
}

/** Current value on one line. */
export interface PaintSummary {
  /** Name of the value. */
  readonly text: string;
  /** CSS `background-image` that shows it; null for none, undefined when several values differ. */
  readonly swatch: string | null | undefined;
}
