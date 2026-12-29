import type { QuirePoint, QuireRect } from "../geometry";

/** Parsed color of a paint token. */
export interface QuirePaintColor {
  /** Red from 0 through 255. */
  readonly red: number;
  /** Green from 0 through 255. */
  readonly green: number;
  /** Blue from 0 through 255. */
  readonly blue: number;
  /** Alpha from 0 through 1. */
  readonly alpha: number;
}

/**
 * Parses a CSS color with the colors an output format supports.
 *
 * @param value - CSS color token.
 * @returns Color, or undefined when unsupported.
 */
export type QuirePaintColorParser = (value: string) => QuirePaintColor | undefined;

/** Picture standing in for a paint an output format cannot describe. */
export interface QuirePaintPicture {
  /** Area the picture covers in canvas coordinate space. */
  readonly rect: QuireRect;
  /** Width in pixels. */
  readonly width: number;
  /** Height in pixels. */
  readonly height: number;
  /** Red, green, blue and straight alpha bytes, row by row from the top. */
  readonly data: Uint8Array;
}

/** Run of straight lines. */
export interface QuirePolyline {
  /** Points in order; a closed line does not repeat its first point. */
  readonly points: readonly QuirePoint[];
  /** Whether the last point connects to the first. */
  readonly closed: boolean;
}

/** Shape of a stroke around a line. */
export interface QuireStrokeShape {
  /** Stroke width. */
  readonly width: number;
  /** Shape where segments meet; mitered by default. */
  readonly join?: "miter" | "round" | "bevel" | undefined;
  /** Longest miter as a ratio of the width, 10 by default. */
  readonly miterLimit?: number | undefined;
  /** Shape of open ends; flat by default. */
  readonly cap?: "butt" | "round" | "square" | undefined;
}

/** Glyph outline as font libraries give it, with the y axis pointing up. */
export interface QuireGlyphOutline {
  /** Drawing commands: `moveTo`, `lineTo`, `quadraticCurveTo`, `bezierCurveTo` and `closePath`. */
  readonly commands: readonly {
    /** Command name. */
    readonly command: string;
    /** Coordinates in font units. */
    readonly args: readonly number[];
  }[];
}

/** Where a glyph outline goes in canvas coordinate space. */
export interface QuireGlyphOutlinePlacement {
  /** Baseline origin. */
  readonly origin: QuirePoint;
  /** Horizontal size of one font unit. */
  readonly scaleX: number;
  /** Vertical size of one font unit. */
  readonly scaleY: number;
  /** Horizontal shift per unit of height, for slanted text. */
  readonly slant?: number | undefined;
}
