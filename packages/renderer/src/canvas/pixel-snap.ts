import type { QuireRect } from "../core/geometry";
import type { Canvas2DRenderTarget } from "./types";

/**
 * Rounds a filled rectangle's edges to device pixels so adjacent fills meet without a seam.
 *
 * Only axis-aligned transforms are aligned, and only rectangles at least one device pixel in
 * both directions: thinner fills keep their antialiasing instead of vanishing or thickening.
 *
 * @param target - Canvas target whose current transform maps to device pixels.
 * @param rect - Rectangle in the target's current coordinates.
 * @returns Aligned rectangle, or the same rectangle when alignment does not apply.
 */
export function snapCanvasFillRect(target: Canvas2DRenderTarget, rect: QuireRect): QuireRect {
  const matrix = target.getTransform?.();
  if (matrix === undefined || matrix.b !== 0 || matrix.c !== 0 || matrix.a <= 0 || matrix.d <= 0) return rect;
  if (rect.width * matrix.a < 1 || rect.height * matrix.d < 1) return rect;
  const left = Math.round(rect.x * matrix.a + matrix.e);
  const right = Math.round((rect.x + rect.width) * matrix.a + matrix.e);
  const top = Math.round(rect.y * matrix.d + matrix.f);
  const bottom = Math.round((rect.y + rect.height) * matrix.d + matrix.f);
  return {
    x: (left - matrix.e) / matrix.a,
    y: (top - matrix.f) / matrix.d,
    width: (right - left) / matrix.a,
    height: (bottom - top) / matrix.d
  };
}
