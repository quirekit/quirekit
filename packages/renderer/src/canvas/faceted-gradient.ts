import type { QuireFacetedGradientPaint } from "../core/display-list";
import type { Canvas2DRenderTarget } from "./types";

/** Tiles by gradient, relative to its own corner, and scale; scrolling moves a gradient without repainting its tile. */
const tiles = new Map<string, OffscreenCanvas>();
const tileCacheLimit = 64;
/** Largest tile, in device pixels; a larger gradient is painted at a lower scale. */
const maxTileArea = 4_194_304;
/** Decimal places that tell two gradients of the same shape apart. */
const keyDigits = 3;

/**
 * Paints a faceted gradient onto a tile and turns the tile into a fill placed over the gradient.
 *
 * @param target - Canvas target the fill is for; its transform decides the tile's resolution.
 * @param gradient - Gradient in the target's coordinate space.
 * @returns Pattern, or undefined when offscreen canvases or patterns are unavailable.
 */
export function createCanvasFacetedPattern(target: Canvas2DRenderTarget, gradient: QuireFacetedGradientPaint): CanvasPattern | undefined {
  if (typeof OffscreenCanvas !== "function" || !target.createPattern) return undefined;
  const points = gradient.facets.flatMap(facet => facet.points);
  if (points.length === 0) return undefined;
  const xs = points.map(point => point.x), ys = points.map(point => point.y), left = Math.min(...xs), top = Math.min(...ys);
  const width = Math.max(...xs) - left, height = Math.max(...ys) - top, matrix = target.getTransform?.();
  const wanted = matrix === undefined ? 1 : Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d)) || 1;
  const scale = Math.min(wanted, Math.sqrt(maxTileArea / Math.max(width * height, 1)));
  if (!(width > 0 && height > 0) || !Number.isFinite(scale)) return undefined;
  const tile = readTile(gradient, left, top, Math.ceil(width * scale), Math.ceil(height * scale), scale);
  const pattern = tile && target.createPattern(tile, "no-repeat");
  if (!pattern) return undefined;
  pattern.setTransform({ a: 1 / scale, b: 0, c: 0, d: 1 / scale, e: left, f: top });
  return pattern;
}

/**
 * @param gradient - Gradient to paint.
 * @param left - Left edge of its pieces.
 * @param top - Top edge of its pieces.
 * @param width - Tile width in pixels.
 * @param height - Tile height in pixels.
 * @param scale - Pixels per coordinate unit.
 * @returns Cached or new tile, or undefined without a canvas context.
 */
function readTile(gradient: QuireFacetedGradientPaint, left: number, top: number, width: number, height: number, scale: number): OffscreenCanvas | undefined {
  const local = (point: { readonly x: number; readonly y: number }) => [(point.x - left).toFixed(keyDigits), (point.y - top).toFixed(keyDigits)];
  const key = JSON.stringify([scale, gradient.stops, gradient.facets.map(facet => [facet.points.map(local), local(facet.from), local(facet.to)])]);
  const cached = tiles.get(key);
  if (cached) {
    tiles.delete(key);
    tiles.set(key, cached);
    return cached;
  }
  const canvas = new OffscreenCanvas(width, height), context = canvas.getContext("2d");
  if (!context) return undefined;
  context.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
  // Two pieces share the pixels along their seam in complementary parts; adding them leaves no line between them.
  context.globalCompositeOperation = "lighter";
  for (const { points, from, to } of gradient.facets) {
    if (from.x === to.x && from.y === to.y) context.fillStyle = gradient.stops[0]?.color ?? "transparent";
    else {
      const paint = context.createLinearGradient(from.x, from.y, to.x, to.y);
      for (const stop of gradient.stops) paint.addColorStop(Math.min(1, Math.max(0, stop.offset)), stop.color);
      context.fillStyle = paint;
    }
    context.beginPath();
    points.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
    context.closePath();
    context.fill();
  }
  if (tiles.size >= tileCacheLimit) tiles.delete(tiles.keys().next().value!);
  tiles.set(key, canvas);
  return canvas;
}
