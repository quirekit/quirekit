import { anchoredPan, clampPan, fitScale, rotatedSize } from "./geometry";
import type { PreviewPoint, PreviewSize } from "./types";

/** @returns A new transform in unscaled natural pixels. */
export function initialImageTransform() {
  return {
    natural: { width: 0, height: 0 }, viewport: { width: 0, height: 0 },
    ready: false, fitted: true, angle: 0, scale: 1, offset: { x: 0, y: 0 }
  };
}

/**
 * Keep gesture calculations synchronous, including two-finger zoom followed by translation.
 * @param state - Mutable transform owned by this stage.
 * @param notify - Request a frame from non-reactive consumers.
 * @returns Geometry and controls for a single image.
 */
export function createImageTransform(state: ReturnType<typeof initialImageTransform>, notify?: () => void) {
  /** @returns Projected image bounds. */
  function bounds() { return rotatedSize(state.natural, state.angle); }
  /** @returns Fitted display scale. */
  function fitRatio() { return fitScale(bounds(), state.viewport); }
  /** @returns Smallest permitted scale for the current stage. */
  function minimum() { return Math.min(.1, fitRatio() / 4); }
  /** Restores the complete rotated image inside the stage. */
  function fit(): void { state.fitted = true; state.scale = fitRatio(); state.offset = { x: 0, y: 0 }; notify?.(); }
  /** @param size - Loaded natural dimensions. */
  function load(size: PreviewSize): void { state.natural = size; state.ready = true; state.angle = 0; fit(); }
  /** @param point - Requested screen-coordinate center. */
  function panTo(point: PreviewPoint): void { state.offset = clampPan(point, bounds(), state.viewport, state.scale); notify?.(); }
  /** @param value - Requested scale. @param anchor - Stage-centered pointer location. */
  function zoomTo(value: number, anchor: PreviewPoint = { x: 0, y: 0 }): void {
    if (!state.ready) return;
    state.fitted = false;
    const next = Math.min(8, Math.max(minimum(), value));
    const center = anchoredPan(state.offset, anchor, next / state.scale);
    state.scale = next; panTo(center);
  }
  /** @param multiplier - Relative zoom factor. */
  function zoomBy(multiplier: number): void { zoomTo(state.scale * multiplier); }
  /** Shows one natural image pixel per CSS pixel. */
  function actual(): void { zoomTo(1); }
  /** @param direction - Positive for clockwise, negative for counterclockwise. */
  function rotate(direction = 1): void { if (state.ready) { state.angle = (state.angle + (direction < 0 ? 270 : 90)) % 360; fit(); } }
  /** @param point - Point kept beneath the pointer when zooming in. */
  function toggle(point: PreviewPoint): void { if (Math.abs(state.scale - fitRatio()) > 0.001) fit(); else zoomTo(Math.max(1, fitRatio() * 2), point); }
  // Resize follows fit only until the user chooses a zoom level.
  /** @param viewport - Measured stage interior in CSS pixels. */
  function resize(viewport: PreviewSize) {
    state.viewport = viewport;
    if (state.fitted) fit();
    else { state.scale = Math.max(minimum(), state.scale); panTo(state.offset); }
  }
  /** @returns Centered, scaled image preserving the current rotation. */
  function imageStyle() {
    return {
      width: state.natural.width * state.scale + "px", height: state.natural.height * state.scale + "px",
      transform: `translate(-50%, -50%) translate(${state.offset.x}px, ${state.offset.y}px) rotate(${state.angle}deg)`
    };
  }
  return { state, fitRatio, minimum, imageStyle, resize, load, fit, panTo, zoomTo, zoomBy, actual, rotate, toggle };
}
