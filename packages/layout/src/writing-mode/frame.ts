import {
  resolveQuirePointBounds,
  resolveQuireRectCorners,
  transformQuirePoint,
  type QuireAffineTransform,
  type QuirePoint,
  type QuireRect
} from "@quirekit/renderer";
import type {
  QuireVerticalWritingMode,
  QuireWritingMode,
  QuireWritingModeFrame
} from "./types";

/**
 * Reports whether a writing mode lays lines out vertically.
 *
 * @param mode - Writing mode, or undefined for the horizontal default.
 * @returns Whether the mode is one of the vertical modes.
 */
export function isQuireVerticalWritingMode(
  mode: QuireWritingMode | null | undefined
): mode is QuireVerticalWritingMode {
  return mode === "vertical-rl" || mode === "sideways-rl" || mode === "sideways-lr";
}

/**
 * Creates the projection between a physical content rectangle and its
 * logical frame.
 *
 * Both projections are quarter turns, so axis-aligned rectangles stay axis
 * aligned in either direction. For the right-to-left modes the logical top-left
 * lands on the physical top-right; for `sideways-lr` on the physical bottom-left.
 *
 * @param physical - Content rectangle in document coordinates.
 * @param mode - Vertical writing mode of the content.
 * @returns Frame carrying both directions of the projection.
 */
export function resolveQuireWritingModeFrame(
  physical: QuireRect,
  mode: QuireVerticalWritingMode
): QuireWritingModeFrame {
  const { x, y, width, height } = physical;
  const rightToLeft = mode !== "sideways-lr";
  return {
    mode,
    physical,
    logical: { x, y, width: height, height: width },
    // Canvas order: x' = a·X + c·Y + e, y' = b·X + d·Y + f.
    toPhysical: rightToLeft
      ? { a: 0, b: 1, c: -1, d: 0, e: x + width + y, f: y - x }
      : { a: 0, b: -1, c: 1, d: 0, e: x - y, f: y + height + x },
    toLogical: rightToLeft
      ? { a: 0, b: -1, c: 1, d: 0, e: x - y, f: x + width + y }
      : { a: 0, b: 1, c: -1, d: 0, e: x + y + height, f: y - x }
  };
}

/**
 * Moves a frame with its owning content when that content is translated.
 *
 * @param frame - Frame to move.
 * @param dx - Horizontal translation.
 * @param dy - Vertical translation.
 * @returns Frame for the translated physical rectangle.
 */
export function translateQuireWritingModeFrame(
  frame: QuireWritingModeFrame,
  dx: number,
  dy: number
): QuireWritingModeFrame {
  if (dx === 0 && dy === 0) return frame;
  const { physical } = frame;
  return resolveQuireWritingModeFrame(
    { x: physical.x + dx, y: physical.y + dy, width: physical.width, height: physical.height },
    frame.mode
  );
}

/**
 * Maps a logical point to document coordinates.
 *
 * @param frame - Writing-mode frame.
 * @param point - Point in logical coordinates.
 * @returns Point in document coordinates.
 */
export function mapQuireLogicalPoint(frame: QuireWritingModeFrame, point: QuirePoint): QuirePoint {
  return transformQuirePoint(point, frame.toPhysical);
}

/**
 * Maps a document point into logical coordinates.
 *
 * @param frame - Writing-mode frame.
 * @param point - Point in document coordinates.
 * @returns Point in logical coordinates.
 */
export function mapQuirePhysicalPoint(frame: QuireWritingModeFrame, point: QuirePoint): QuirePoint {
  return transformQuirePoint(point, frame.toLogical);
}

/**
 * Maps a logical rectangle to document coordinates.
 *
 * @param frame - Writing-mode frame.
 * @param rect - Rectangle in logical coordinates.
 * @returns Axis-aligned rectangle in document coordinates with the same area.
 */
export function mapQuireLogicalRect(frame: QuireWritingModeFrame, rect: QuireRect): QuireRect {
  return mapRect(rect, frame.toPhysical);
}

/**
 * Maps a document rectangle into logical coordinates.
 *
 * @param frame - Writing-mode frame.
 * @param rect - Rectangle in document coordinates.
 * @returns Axis-aligned rectangle in logical coordinates with the same area.
 */
export function mapQuirePhysicalRect(frame: QuireWritingModeFrame, rect: QuireRect): QuireRect {
  return mapRect(rect, frame.toLogical);
}

/**
 * Maps a rectangle through a quarter-turn transform.
 *
 * @param rect - Source rectangle.
 * @param transform - Quarter-turn affine.
 * @returns Bounds of the mapped corners.
 */
function mapRect(rect: QuireRect, transform: QuireAffineTransform): QuireRect {
  return resolveQuirePointBounds(
    resolveQuireRectCorners(rect).map((corner) => transformQuirePoint(corner, transform))
  );
}
