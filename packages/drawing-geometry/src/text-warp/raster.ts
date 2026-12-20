import type { DrawingGeometrySegment } from "../evaluation/types";
import { positionDrawingWarpInk } from "./bounds";
import { traceDrawingWarpInk } from "./trace";
import type { DrawingWarpInkSource, DrawingWarpSampler } from "./types";

/**
 * Builds a per-frame fallback for a host that can paint a system font but
 * cannot access its font program. The geometry core never opens a resource.
 * @param sample - Host-owned monochrome coverage sampler.
 * @returns Size-normalized outline source bounded by cluster count and sample area.
 */
export function createDrawingWarpRasterSource(sample: DrawingWarpSampler): DrawingWarpInkSource {
  const cache = new Map<string, readonly DrawingGeometrySegment[] | undefined>();
  let remaining = 5_000_000;
  return request => {
    const { text, size, font, width } = request;
    if (!text.trim()) return [];
    if (text.length > 64 || !(size > 0 && width > 0) || /[\p{Extended_Pictographic}\u200d\ufe0f]/u.test(text)) return undefined;
    const key = JSON.stringify([text, font, size, width]);
    if (cache.has(key)) return cache.get(key);
    const em = 120, scale = size / em, x = 48, y = 164;
    const w = Math.ceil(width / scale) + 2 * x, h = 232;
    if (!(w > 0 && w <= 512) || remaining < w * h || cache.size >= 128) return undefined;
    remaining -= w * h;
    const css = font.replace(/\d+(?:\.\d+)?px/u, em + "px");
    const pixels = sample(text, css, w, h, x, y);
    const path = pixels && traceDrawingWarpInk(pixels, w, h);
    const result = path && positionDrawingWarpInk(path, scale, -x * scale, -y * scale);
    cache.set(key, result);
    return result;
  };
}
