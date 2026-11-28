import type { DrawingFrame, DrawingFramePoint } from "./types";

/**
 * Translates a frame by pointer displacement.
 *
 * @param frame - Accepted start frame.
 * @param start - Gesture origin.
 * @param current - Current pointer point.
 * @returns Translated preview frame.
 */
export function moveDrawingFrame(
  frame: DrawingFrame,
  start: DrawingFramePoint,
  current: DrawingFramePoint
): DrawingFrame {
  return {
    ...frame,
    rect: {
      ...frame.rect,
      x: frame.rect.x + current.x - start.x,
      y: frame.rect.y + current.y - start.y
    }
  };
}

/**
 * Rotates a frame around its accepted center.
 *
 * @param frame - Accepted start frame.
 * @param start - Gesture origin.
 * @param current - Current pointer point.
 * @returns Rotated preview frame.
 */
export function rotateDrawingFrame(
  frame: DrawingFrame,
  start: DrawingFramePoint,
  current: DrawingFramePoint
): DrawingFrame {
  const center = {
    x: frame.rect.x + frame.rect.width / 2,
    y: frame.rect.y + frame.rect.height / 2
  };
  const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
  const currentAngle = Math.atan2(current.y - center.y, current.x - center.x);
  const delta = (currentAngle - startAngle) * 180 / Math.PI;
  return { ...frame, rotation: normalizeRotation(frame.rotation + delta) };
}

/**
 * Normalizes a clockwise rotation to `[0, 360)`.
 *
 * @param rotation - Candidate degree value.
 * @returns Normalized rotation.
 */
function normalizeRotation(rotation: number): number {
  const normalized = rotation % 360;
  const positive = normalized < 0 ? normalized + 360 : normalized;
  return Math.abs(positive) < 1e-10 ? 0 : Math.round(positive * 1e10) / 1e10;
}
