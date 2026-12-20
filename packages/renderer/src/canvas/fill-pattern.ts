import type { QuireFillPattern } from "../core/display-list";
import type { QuireRect } from "../core/geometry";
import type { Canvas2DRenderTarget } from "./types";

/** Tile canvases keyed by pattern bits and colors; documents use only a handful of patterns. */
const tiles = new Map<string, CanvasImageSource>();
const tileCacheLimit = 64;

/**
 * Paints a bitmap pattern over a rectangle, anchored at the canvas coordinate origin.
 *
 * The tile holds one pixel per pattern cell; the target is scaled by the cell size while
 * filling so the browser resamples the tile at the device resolution.
 *
 * @param target - Canvas target with pattern support.
 * @param rect - Rectangle already aligned by the caller.
 * @param pattern - Bitmap pattern and its two colors.
 * @returns Whether the pattern was painted; false leaves the caller's solid fill as the fallback.
 */
export function paintCanvasFillPattern(target: Canvas2DRenderTarget, rect: QuireRect, pattern: QuireFillPattern): boolean {
  const size = pattern.cellSize;
  return withCanvasPatternPaint(target, pattern, () => target.fillRect(rect.x / size, rect.y / size, rect.width / size, rect.height / size));
}

/**
 * Fills the target's current path with a bitmap pattern anchored at the canvas coordinate origin.
 *
 * @param target - Canvas target whose current path is already built.
 * @param pattern - Bitmap pattern and its two colors.
 * @param rule - Interior rule of the current path.
 * @returns Whether the pattern was painted.
 */
export function fillCanvasPathPattern(target: Canvas2DRenderTarget, pattern: QuireFillPattern, rule?: "evenodd" | "nonzero"): boolean {
  return withCanvasPatternPaint(target, pattern, () => rule ? target.fill?.(rule) : target.fill?.());
}

/**
 * Runs a fill with the pattern as fill style while the target is scaled to one unit per cell.
 *
 * @param target - Canvas target with pattern support.
 * @param pattern - Bitmap pattern.
 * @param fill - Fill operation in cell units.
 * @returns Whether the pattern was available.
 */
function withCanvasPatternPaint(target: Canvas2DRenderTarget, pattern: QuireFillPattern, fill: () => void): boolean {
  const size = pattern.cellSize;
  if (!target.createPattern || !target.transform || !target.save || !target.restore || !(size > 0)) return false;
  const tile = readTile(pattern);
  const paint = tile && target.createPattern(tile, "repeat");
  if (!paint) return false;
  target.save();
  try {
    target.transform(size, 0, 0, size, 0, 0);
    target.fillStyle = paint;
    fill();
  } finally {
    target.restore();
  }
  return true;
}

/** @param pattern - Bitmap pattern. @returns Cached one-pixel-per-cell tile, or undefined without an offscreen canvas. */
function readTile(pattern: QuireFillPattern): CanvasImageSource | undefined {
  const key = `${pattern.rows.join(",")}|${pattern.foreground}|${pattern.background}`;
  const cached = tiles.get(key);
  if (cached) return cached;
  if (typeof OffscreenCanvas !== "function" || pattern.rows.length === 0) return undefined;
  const canvas = new OffscreenCanvas(8, pattern.rows.length);
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  context.fillStyle = pattern.background;
  context.fillRect(0, 0, 8, pattern.rows.length);
  context.fillStyle = pattern.foreground;
  pattern.rows.forEach((row, y) => {
    for (let x = 0; x < 8; x += 1) if (row & (0x80 >> x)) context.fillRect(x, y, 1, 1);
  });
  if (tiles.size >= tileCacheLimit) tiles.delete(tiles.keys().next().value!);
  tiles.set(key, canvas);
  return canvas;
}
