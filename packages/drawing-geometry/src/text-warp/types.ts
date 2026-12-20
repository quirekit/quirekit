import type { DrawingGeometryPoint, DrawingGeometrySegment } from "../evaluation/types";
import type { DrawingGuide, PresetPathOperation } from "../presets/types";
import type { DrawingTextWarp } from "../model/types";

/** Compiled adjustment defaults, derived guides and path commands in definition order. */
export type WarpProgram = readonly [readonly DrawingGuide[], readonly DrawingGuide[], readonly (readonly PresetPathOperation[])[]];

/** Optional parameter interpolation for horizontal half and full ellipses. */
export interface DrawingWarpSampling {
  /** Number of evenly spaced distance intervals, from 4 to 256. */
  readonly intervals: number;
  /** Zero-based paths known to omit the last knot, with the original advance retained. */
  readonly omitLast?: readonly number[];
  /**
   * @param position - Travel in quarters of a turn, measured by length.
   * @param count - Two or four quarters.
   * @param rx - Horizontal radius.
   * @param ry - Vertical radius.
   * @param length - Arc length of one quarter.
   * @returns Local displacement along the curve for an intermediate knot.
   */
  readonly offset?: (position: number, count: number, rx: number, ry: number, length: number) => number;
}

/** A path with a reusable cumulative length table in local drawing units. */
export interface DrawingWarpPath {
  /** Geometric path before flattening. */
  readonly segments: readonly DrawingGeometrySegment[];
  /** Arc length of the flattened path. */
  readonly length: number;
  /**
   * @param fraction - Fraction of the complete path length.
   * @returns Position along this path.
   */
  at(fraction: number): DrawingGeometryPoint;
}

/** Evaluated paths in the original text frame, before slide or page transforms. */
export interface DrawingWarpGeometry {
  /** Odd path counts define baselines. Even counts define upper and lower boundary pairs. */
  readonly kind: "path" | "envelope";
  /** Paths in declaration order. */
  readonly paths: readonly DrawingWarpPath[];
}

/** Local rectangle belonging to the host. */
export interface DrawingWarpBox {
  /** Left edge. */
  readonly x: number;
  /** Top edge. */
  readonly y: number;
  /** Width before rotation. */
  readonly width: number;
  /** Height before rotation. */
  readonly height: number;
}

/** One shaped cluster in visual order. */
export interface DrawingWarpGlyph {
  /** Line ordinal, increasing downwards. */
  readonly line: number;
  /** Horizontal advance including spaces. */
  readonly width: number;
  /** Pair adjustment before this glyph, separate from its natural advance. */
  readonly spacingBefore?: number;
  /** Local offset along a baseline before fitting, independent of advance and alignment. */
  readonly trackOffset?: number;
  /** Font size in the same units as the box. */
  readonly size: number;
  /** Signed distance above the baseline to the top of the ink. */
  readonly inkAscent?: number;
  /** Signed distance below the baseline to the bottom of the ink. */
  readonly inkDescent?: number;
  /** Explicit alignment of the line on a baseline track. */
  readonly align?: "start" | "center" | "end";
}

/** Placement about the center of a cluster's baseline. */
export interface DrawingWarpPlacement extends DrawingGeometryPoint {
  /** Horizontal projection of the local x axis. */
  readonly a: number;
  /** Vertical projection of the local x axis. */
  readonly b: number;
  /** Horizontal projection of the local y axis. */
  readonly c: number;
  /** Vertical projection of the local y axis. */
  readonly d: number;
  /** Tangent angle in radians, excluding reflection for sheared text. */
  readonly angle: number;
  /** Whether the placement is an envelope projection. */
  readonly shear: boolean;
  /** Signed horizontal scale. */
  readonly scaleX: number;
  /** Vertical scale. */
  readonly scaleY: number;
}

/** Preset source retained with the existing path and envelope inspection API. */
export type DrawingWarpShape = {
  /** Host-specific sampling, absent for ordinary geometric projection. */
  readonly sampling?: DrawingWarpSampling;
  /** The original preset and guides. Absent on caller-defined curves. */
  readonly source?: DrawingTextWarp;
} & (
  | {
    /** Text runs on a baseline. */
    readonly kind: "path";
    /** First ray in clockwise radians. */
    readonly start: number;
    /** Signed angular span in radians. */
    readonly sweep: number;
  }
  | {
    /** Text fills one or more bands. */
    readonly kind: "envelope";
    /** Normalized first upper boundary on a square, for preset inspection. */
    readonly top: (fraction: number) => number;
    /** Normalized first lower boundary on a square, for preset inspection. */
    readonly bottom: (fraction: number) => number;
  }
);

/** Positioned cluster with glyph-local baseline-relative contours. */
export interface DrawingWarpInkGlyph {
  /** Explicit row alignment when a shorter band sets the common scale. */
  readonly align?: DrawingWarpGlyph["align"];
  /** Logical line index. */
  readonly line: number;
  /** Baseline origin in source coordinates. */
  readonly x: number;
  /** Baseline ordinate in source coordinates. */
  readonly y: number;
  /** Advance, including whitespace. */
  readonly width: number;
  /** Empty for a space, otherwise local unrotated contours. */
  readonly segments: readonly DrawingGeometrySegment[];
}

/** Cluster request with text and the host's chosen font. */
export interface DrawingWarpInkRequest {
  /** Entire grapheme cluster. */
  readonly text: string;
  /** CSS font shorthand, including weight and style. */
  readonly font: string;
  /** Em size in CSS pixels. */
  readonly size: number;
  /** Measured horizontal advance. */
  readonly width: number;
}

/** Resolves baseline-relative contours, or undefined when a cluster needs natural text paint. */
export type DrawingWarpInkSource = (request: DrawingWarpInkRequest) => readonly DrawingGeometrySegment[] | undefined;

/** Samples host-owned monochrome text into a transparent RGBA surface. */
export type DrawingWarpSampler = (text: string, font: string, width: number, height: number, x: number, y: number) => Uint8ClampedArray | undefined;
