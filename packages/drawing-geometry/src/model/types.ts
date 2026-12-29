import type { DrawingPresetName } from "../presets/types";
import type { DrawingResizePolicy } from "./resize/types";

/** Finite point in a custom path's own coordinate space. */
export interface DrawingShapePoint {
  /** Horizontal coordinate. */
  readonly x: number;
  /** Vertical coordinate. */
  readonly y: number;
}

/** Numeric path operation; formulas and guides remain preservation evidence. */
export type DrawingShapeSegment =
  | { readonly kind: "move-to" | "line-to"; readonly point: DrawingShapePoint }
  | { readonly kind: "quadratic-curve-to"; readonly control: DrawingShapePoint; readonly point: DrawingShapePoint }
  | { readonly kind: "bezier-curve-to"; readonly control1: DrawingShapePoint; readonly control2: DrawingShapePoint; readonly point: DrawingShapePoint }
  | { readonly kind: "close-path" };

/** Independent custom path, scaled into the drawing's requested extent. */
export interface DrawingShapePath {
  /** Positive horizontal coordinate-space extent. */
  readonly width: number;
  /** Positive vertical coordinate-space extent. */
  readonly height: number;
  /** Whether this path participates in shape fill. */
  readonly fill: boolean;
  /** Whether this path participates in shape stroke. */
  readonly stroke: boolean;
  /** Ordered numeric operations beginning with a move. */
  readonly segments: readonly DrawingShapeSegment[];
}

/** Normalized geometry-owned text rectangle before body insets are applied. */
export interface DrawingShapeTextRect {
  /** Left fraction of the drawing width. */
  readonly left: number;
  /** Top fraction of the drawing height. */
  readonly top: number;
  /** Right fraction of the drawing width. */
  readonly right: number;
  /** Bottom fraction of the drawing height. */
  readonly bottom: number;
}

/** Preset or fixed numeric custom geometry of a drawing shape. */
export type DrawingShapeGeometry =
  | { readonly kind: "preset"; readonly preset: DrawingPresetName; readonly adjustment?: number; readonly adjustments?: Readonly<Record<string, number>> }
  | { readonly kind: "custom"; readonly paths: readonly DrawingShapePath[]; readonly textRect?: DrawingShapeTextRect };

/** Drawing geometry families. */
export type DrawingKind =
  | "shape"
  | "rectangle"
  | "ellipse"
  | "line"
  | "horizontal-text-box"
  | "picture"
  | "embedded";

/** Opaque reference to independently owned embedded content. */
export interface DrawingEmbeddedReference {
  /** Document-local stable content identity, interpreted only by its owner. */
  readonly contentId: string;
  /** Persisted display image used while the owner's renderer is not loaded. */
  readonly replacement?: DrawingEmbeddedReplacement;
}

/**
 * Persisted PNG standing in for embedded content, like an OLE presentation image.
 * The owner accepts it only while `signature` matches its current content.
 */
export interface DrawingEmbeddedReplacement {
  /** Owner-defined content signature the image was rendered from. */
  readonly signature: string;
  /** PNG data URL. */
  readonly dataUrl: string;
  /** PNG width in pixels. */
  readonly width: number;
  /** PNG height in pixels. */
  readonly height: number;
}

/** Transient presentation facts; never persisted as document content. */
export interface DrawingEmbeddedPresentation {
  /** Prepared resource identity accepted by the mounted image pipeline. */
  readonly resourceKey?: string;
  /** Description shown while no prepared image is available. */
  readonly label: string;
  /** Why the embedded image cannot be displayed; set for pictures whose content is missing, unsupported or unreadable. */
  readonly unavailableImage?: "missing" | "unsupported" | "unreadable";
  /** Input revision used to invalidate retained paint. */
  readonly signature: string;
  /** Explicit owner authorization and transient bounds for resizing this embedding. */
  readonly resizePolicy?: DrawingResizePolicy;
}

/** Requested drawing extent before layout constraints are applied. */
export interface DrawingExtent {
  /** Requested inline size; line families may have one zero-sized axis. */
  readonly width: number;
  /** Requested block size; line families may have one zero-sized axis. */
  readonly height: number;
}

/** Persisted drawing transform intent. */
export interface DrawingTransform {
  /** Clockwise rotation in degrees. */
  readonly rotation: number;
  /** Whether the drawing is mirrored across its vertical axis. */
  readonly flipHorizontal: boolean;
  /** Whether the drawing is mirrored across its horizontal axis. */
  readonly flipVertical: boolean;
  /** Whether manipulation preserves the requested aspect ratio. */
  readonly lockAspectRatio: boolean;
}

/** Canonical drawing fill. */
export interface DrawingFill {
  /** Whether fill is disabled or uses one solid color, a gradient or a two-color pattern. */
  readonly kind: "none" | "solid" | "gradient" | "pattern";
  /** Solid color, or the fallback color of a gradient or pattern; null when fill is disabled. */
  readonly color: string | null;
  /** Fill opacity from zero through one. */
  readonly opacity: number;
  /** Gradient definition when kind is gradient. */
  readonly gradient?: DrawingGradient;
  /** Pattern definition when kind is pattern. */
  readonly pattern?: DrawingPatternFill;
}

/** One gradient color stop. */
export interface DrawingGradientStop {
  /** Position along the gradient from zero through one. */
  readonly position: number;
  /** Stop color token. */
  readonly color: string;
  /** Stop opacity from zero through one. */
  readonly opacity: number;
}

/** Fractions of the frame, measured inward from each edge, bounding a path gradient's focus. */
export interface DrawingGradientFocus {
  /** Inset from the left edge. */
  readonly left: number;
  /** Inset from the top edge. */
  readonly top: number;
  /** Inset from the right edge. */
  readonly right: number;
  /** Inset from the bottom edge. */
  readonly bottom: number;
}

/** DrawingML gradient fill. */
export interface DrawingGradient {
  /** Linear gradient, or a path gradient spreading from the focus. */
  readonly type: "linear" | "circle" | "rect" | "shape";
  /** Clockwise linear direction in degrees; zero runs left to right. */
  readonly angle: number;
  /** Whether the angle is defined in the unit square and scaled with the frame. */
  readonly scaled: boolean;
  /** Whether the gradient turns and mirrors with the shape. */
  readonly rotateWithShape: boolean;
  /** Path gradient focus. */
  readonly focus: DrawingGradientFocus;
  /** Color stops in ascending position order. */
  readonly stops: readonly DrawingGradientStop[];
}

/** DrawingML two-color preset pattern fill. */
export interface DrawingPatternFill {
  /** DrawingML pattern preset name. */
  readonly preset: string;
  /** Color of the pattern's set cells. */
  readonly foreground: string;
  /** Color of the pattern's clear cells. */
  readonly background: string;
}

/** DrawingML outer shadow. */
export interface DrawingShadow {
  /** Shadow color token. */
  readonly color: string;
  /** Shadow opacity from zero through one. */
  readonly opacity: number;
  /** Blur radius in layout units. */
  readonly blur: number;
  /** Offset distance in layout units. */
  readonly distance: number;
  /** Clockwise offset direction in degrees; zero points right. */
  readonly direction: number;
}

/** Preset dash of a drawing line (ECMA-376 Part 1, 20.1.10.49 ST_PresetLineDashVal). */
export type DrawingStrokeDash = "solid" | "dot" | "dash" | "dash-dot" | "long-dash" | "long-dash-dot" | "long-dash-dot-dot"
  | "system-dot" | "system-dash" | "system-dash-dot" | "system-dash-dot-dot";

/** Canonical drawing stroke. */
export interface DrawingStroke {
  /** Whether stroke is disabled or uses one solid color. */
  readonly kind: "none" | "solid";
  /** Solid color token, or null when stroke is disabled. */
  readonly color: string | null;
  /** Stroke width in layout units. */
  readonly width: number;
  /** Stroke opacity from zero through one. */
  readonly opacity: number;
  /** Canonical dash preset. */
  readonly dash: DrawingStrokeDash;
  /** Marker at the start of an open path. */
  readonly headEnd?: DrawingLineEnd;
  /** Marker at the end of an open path. */
  readonly tailEnd?: DrawingLineEnd;
  /** Compound line style; absent means a single line. */
  readonly compound?: "sng" | "dbl" | "thickThin" | "thinThick" | "tri";
}

/** A DrawingML line-end marker. */
export interface DrawingLineEnd {
  /** Marker shape. */
  readonly type: "triangle" | "stealth" | "diamond" | "oval" | "arrow";
  /** Marker width class across the line. */
  readonly width: "sm" | "med" | "lg";
  /** Marker length class along the line. */
  readonly length: "sm" | "med" | "lg";
}

/** Independent visual appearance owned by a drawing payload. */
export interface DrawingAppearance {
  /** Drawing fill. */
  readonly fill: DrawingFill;
  /** Drawing outline. */
  readonly stroke: DrawingStroke;
  /** Outer shadow cast by the whole shape. */
  readonly shadow?: DrawingShadow;
}

/** Insets between a drawing frame and its rich-text story. */
export interface DrawingTextInsets {
  /** Block-start inset. */
  readonly top: number;
  /** Inline-end inset. */
  readonly right: number;
  /** Block-end inset. */
  readonly bottom: number;
  /** Inline-start inset. */
  readonly left: number;
}

/**
 * Axes on which a measured story sizes its content frame. `width` follows the
 * longest unwrapped line both ways and keeps the authored height.
 */
export type DrawingTextFrameGrowth = "height" | "width" | "width-and-height";

/** Persisted text-body layout properties independent of rich story content. */
export interface DrawingTextBody {
  /** Frame-to-text insets. */
  readonly insets: DrawingTextInsets;
  /** Vertical placement of text inside the frame. */
  readonly verticalAlignment: "top" | "center" | "bottom";
  /** Whether rich text wraps inside the frame extent. */
  readonly wrapInside: boolean;
  /** Clockwise text rotation in degrees. */
  readonly rotation: number;
  /** Whether text stays visually upright when the drawing rotates. */
  readonly upright: boolean;
  /** Text/frame fitting policy. */
  readonly autofit: "none" | "shape-to-text" | "shrink-text" | "fit-frame";
  /** Optional glyph opacity; absence is fully opaque. */
  readonly opacity?: number;
  /** Opaque foreground inherited by text without a resolved color of its own. */
  readonly defaultColor?: string;
  /** Vertical text flow; absence is horizontal. */
  readonly writingMode?: DrawingTextWritingMode;
  /** Preset warp bending the text; absence keeps any producer warp as preserved XML. */
  readonly warp?: DrawingTextWarp;
}

/** DrawingML preset text warp (`a:prstTxWarp`). */
export interface DrawingTextWarp {
  /** Preset name (`ST_TextShapeType`), such as `textArchUp`; `textNoShape` keeps text straight. */
  readonly preset: string;
  /** Adjust values by guide name, in DrawingML units. */
  readonly adjustments?: Readonly<Record<string, number>>;
}

/**
 * Vertical text flows of a drawing, named after CSS `writing-mode`:
 * `vertical-rl` keeps East Asian characters upright, `sideways-rl` turns every
 * glyph clockwise and `sideways-lr` turns every glyph counter-clockwise.
 */
export type DrawingTextWritingMode = "vertical-rl" | "sideways-rl" | "sideways-lr";

/**
 * Canonical payload of one drawing object.
 *
 * @typeParam Picture - Raster picture semantics owned by the document model.
 */
export interface DrawingPayload<Picture = unknown> {
  /** Stable identity of the drawing payload. */
  readonly drawingId: string;
  /** Drawing geometry family. */
  readonly kind: DrawingKind;
  /** Explicit geometry required for the shape kind; absent on legacy kinds. */
  readonly geometry?: DrawingShapeGeometry;
  /** Requested drawing extent. */
  readonly extent: DrawingExtent;
  /** Drawing transform intent. */
  readonly transform: DrawingTransform;
  /** Drawing fill and stroke. */
  readonly appearance: DrawingAppearance;
  /** Optional text-body properties; rich content remains in a referenced story. */
  readonly textBody: DrawingTextBody | null;
  /** Optional raster Picture semantics, present only for the picture kind. */
  readonly picture: Picture | null;
  /** Independent embedded content reference, present only for the embedded kind. */
  readonly embedded?: DrawingEmbeddedReference;
}
