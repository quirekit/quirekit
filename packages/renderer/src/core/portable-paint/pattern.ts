import type { QuireFillPattern } from "../display-list";
import type { QuireRect, QuireSize } from "../geometry";
import type { QuirePaintColor, QuirePaintColorParser } from "./types";

/** Pixels along one tile cell, so its edges stay sharp when readers smooth pictures. */
const sharpest = 4;
/** Most pixels of one picture, unless one pixel per tile cell already takes more. */
const mostPixels = 4_000_000;

/** Bitmap with two colors. */
export interface QuireTwoColorBitmap {
  /** Width in pixels. */
  readonly width: number;
  /** Height in pixels. */
  readonly height: number;
  /** Rows of one bit per pixel, leftmost pixel in the highest bit, each padded to whole bytes. */
  readonly bits: Uint8Array;
  /** Colors of clear bits, then of set bits. */
  readonly colors: readonly [QuirePaintColor, QuirePaintColor];
}

/** A pattern drawn over one rectangle. */
export interface QuireFillPatternPicture {
  /** Pixels of whole tile cells around the rectangle. */
  readonly bitmap: QuireTwoColorBitmap;
  /** Area the bitmap covers in canvas coordinate space. */
  readonly bitmapRect: QuireRect;
  /** Part of the picture the rectangle shows, in pixels. */
  readonly sourceRect: QuireRect;
  /** Picture size in pixels. */
  readonly sourceSize: QuireSize;
}

/**
 * Draws a tiled pattern over a rectangle. Tiles count from the coordinate origin, as the canvas paints them, so
 * neighboring rectangles continue one another.
 *
 * @param pattern - Bitmap tile.
 * @param rect - Filled rectangle in the pattern's coordinates.
 * @param parse - Color parser.
 * @returns The picture, or undefined for an empty rectangle or an unsupported color.
 */
export function drawQuireFillPattern(pattern: QuireFillPattern, rect: QuireRect, parse: QuirePaintColorParser): QuireFillPatternPicture | undefined {
  const { cellSize, rows } = pattern;
  const background = parse(pattern.background);
  const foreground = parse(pattern.foreground);
  if (!background || !foreground || !rows.length || !(cellSize > 0)) {
    return undefined;
  }

  // Rounding slack keeps an edge that lies on a cell line from taking in one more cell.
  const left = Math.floor(rect.x / cellSize + 1e-6);
  const top = Math.floor(rect.y / cellSize + 1e-6);
  const columns = Math.ceil((rect.x + rect.width) / cellSize - 1e-6) - left;
  const lines = Math.ceil((rect.y + rect.height) / cellSize - 1e-6) - top;
  if (!(columns > 0 && lines > 0)) {
    return undefined;
  }

  let sharp = sharpest;
  while (sharp > 1 && columns * lines * sharp * sharp > mostPixels) {
    sharp--;
  }

  const width = columns * sharp;
  const height = lines * sharp;
  const stride = Math.ceil(width / 8);
  const bits = new Uint8Array(stride * height);
  for (let line = 0; line < lines; line++) {
    const tile = rows[modulo(top + line, rows.length)]!;
    const start = line * sharp * stride;
    for (let x = 0; x < width; x++) {
      if (tile & (0x80 >> modulo(left + Math.floor(x / sharp), 8))) {
        bits[start + (x >> 3)]! |= 0x80 >> (x & 7);
      }
    }
    for (let copy = 1; copy < sharp; copy++) {
      bits.copyWithin(start + copy * stride, start, start + stride);
    }
  }

  const scale = sharp / cellSize;
  return {
    bitmap: {
      width,
      height,
      bits,
      colors: [background, foreground]
    },
    bitmapRect: { x: left * cellSize, y: top * cellSize, width: columns * cellSize, height: lines * cellSize },
    sourceRect: {
      x: Math.max(0, rect.x * scale - left * sharp),
      y: Math.max(0, rect.y * scale - top * sharp),
      width: rect.width * scale,
      height: rect.height * scale
    },
    sourceSize: { width, height }
  };
}

/**
 * @param value - Integer.
 * @param length - Positive period.
 * @returns The remainder from 0 up to the period, for negative values too.
 */
function modulo(value: number, length: number): number {
  return ((value % length) + length) % length;
}
