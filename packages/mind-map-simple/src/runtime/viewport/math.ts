/** @param value - Requested scale. @returns A finite zoom ratio inside the supported range. */
export function clampMindMapZoom(value: number): number {
  if (!Number.isFinite(value)) throw new Error("Mind map zoom must be finite");
  return Math.min(3, Math.max(0.1, value));
}

/** @param delta - Standard wheel delta. @param mode - Pixel/line/page unit. @param page - Viewport extent. @returns Bounded CSS pixel delta. */
export function wheelPixels(delta: number, mode: number, page: number): number {
  if (!Number.isFinite(delta)) return 0;
  const pixels = delta * (mode === 1 ? 16 : mode === 2 ? page : 1);
  return Math.max(-160, Math.min(160, pixels));
}

/** Largest pan per frame; trackpad scrolling moves the canvas one to one below it. */
const MAX_PAN_PER_FRAME = 480;

/** @param x - Accumulated horizontal motion. @param y - Accumulated vertical motion. @returns Vector capped per frame. */
export function boundedPan(x: number, y: number): readonly [number, number] {
  const ratio = Math.min(1, MAX_PAN_PER_FRAME / Math.max(1, Math.hypot(x, y)));
  return [x * ratio, y * ratio];
}

/**
 * Converts one zooming wheel event into a natural-log scale step. A trackpad pinch sends many
 * small deltas and follows the fingers; a mouse notch (about 100px) is capped near 22%.
 * @param pixels - Vertical wheel delta in CSS pixels; negative zooms in.
 * @returns Log of the scale factor to apply.
 */
export function wheelZoomStep(pixels: number): number {
  return Math.max(-0.2, Math.min(0.2, -pixels * 0.01));
}
