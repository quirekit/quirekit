import { resolveQuireImagePaintBounds, type QuireImageTransform, type QuireRect } from "@quirekit/renderer";
import type { QuireInlineDrawingFrame, QuireInlineDrawingSize, QuireInlineDrawingTransformInput } from "./types";

/**
 * Resolves where a drawing paints inside the box it occupies in its line.
 *
 * The occupied box may differ from the drawing's own size (a document model may reserve the turned footprint).
 * The unrotated frame keeps its own size, shares the occupied box's centre and turns about that centre.
 *
 * @param occupied - Box accepted by inline placement.
 * @param drawing - Unrotated drawing size.
 * @param transform - Authored rotation and mirroring.
 * @returns Frame relative to the occupied box, renderer transform, and paint overflow beyond the frame.
 */
export function resolveQuireInlineDrawingFrame(
  occupied: QuireInlineDrawingSize,
  drawing: QuireInlineDrawingSize,
  transform: QuireInlineDrawingTransformInput
): QuireInlineDrawingFrame {
  const frame = { x: (occupied.width - drawing.width) / 2, y: (occupied.height - drawing.height) / 2, ...drawing };
  const imageTransform = createQuireInlineDrawingImageTransform(transform);
  const local = { x: 0, y: 0, ...drawing };
  const bounds = imageTransform === undefined ? local
    : resolveQuireImagePaintBounds({ id: "drawing-frame-bounds", kind: "image", rect: local, transform: imageTransform });
  const overflow = {
    top: Math.max(0, -bounds.y),
    right: Math.max(0, bounds.x + bounds.width - drawing.width),
    bottom: Math.max(0, bounds.y + bounds.height - drawing.height),
    left: Math.max(0, -bounds.x)
  };
  const moved = frame.x !== 0 || frame.y !== 0;
  return {
    ...(moved ? { frame } : {}),
    ...(imageTransform === undefined ? {} : { imageTransform }),
    ...(overflow.top || overflow.right || overflow.bottom || overflow.left ? { overflow } : {})
  };
}

/**
 * Projects authored rotation and mirroring into renderer image semantics.
 *
 * @param transform - Authored rotation and mirroring.
 * @returns Image transform, or undefined for the identity.
 */
export function createQuireInlineDrawingImageTransform(
  transform: QuireInlineDrawingTransformInput
): QuireImageTransform | undefined {
  if (transform.rotation % 360 === 0 && !transform.flipHorizontal && !transform.flipVertical) return undefined;
  return { rotation: transform.rotation, flipHorizontal: transform.flipHorizontal, flipVertical: transform.flipVertical };
}

/**
 * Places a frame relative to the occupied rectangle in document space.
 *
 * @param occupied - Occupied rectangle in document coordinates.
 * @param frame - Frame relative to the occupied rectangle, if it differs.
 * @returns Frame rectangle in document coordinates.
 */
export function placeQuireInlineDrawingFrame(occupied: QuireRect, frame: QuireRect | undefined): QuireRect {
  return frame === undefined ? occupied : { x: occupied.x + frame.x, y: occupied.y + frame.y, width: frame.width, height: frame.height };
}

/**
 * Bounds the region an inline drawing owns: its footprint in the line and its frame.
 *
 * @param occupied - Occupied rectangle in document coordinates.
 * @param frame - Frame rectangle in document coordinates.
 * @returns Smallest rectangle containing both.
 */
export function boundQuireInlineDrawingRegion(occupied: QuireRect, frame: QuireRect): QuireRect {
  if (frame === occupied) return occupied;
  const x = Math.min(occupied.x, frame.x);
  const y = Math.min(occupied.y, frame.y);
  return { x, y, width: Math.max(occupied.x + occupied.width, frame.x + frame.width) - x,
    height: Math.max(occupied.y + occupied.height, frame.y + frame.height) - y };
}
