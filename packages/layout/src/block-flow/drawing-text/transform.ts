import { createQuireCenterRotationTransform, resolveQuirePointBounds, resolveQuireRectCorners,
  transformQuirePoint, type QuireAffineTransform, type QuireRect } from "@quirekit/renderer";
import type { QuireDrawingTextFrameGeometry, QuireDrawingTextLayoutBox } from "./types";

/**
 * Fits a complete measured text frame, then rotates it about the drawing center.
 * @param natural - Translated, unscaled story rectangle.
 * @param frame - Accepted inner drawing frame.
 * @param rotation - Clockwise drawing rotation.
 * @param flipHorizontal - Mirror across the vertical centerline.
 * @param flipVertical - Mirror across the horizontal centerline.
 * @returns One affine shared by Canvas/SVG and paint bounds.
 */
export function createQuireDrawingTextFitTransform(
  natural: QuireRect,
  frame: QuireRect,
  rotation: number,
  flipHorizontal = false,
  flipVertical = false
): QuireAffineTransform {
  const sx = frame.width / Math.max(0.01, natural.width) * (flipHorizontal ? -1 : 1);
  const sy = frame.height / Math.max(0.01, natural.height) * (flipVertical ? -1 : 1);
  const tx = frame.x + (flipHorizontal ? frame.width : 0) - sx * natural.x;
  const ty = frame.y + (flipVertical ? frame.height : 0) - sy * natural.y;
  const rotate = createQuireCenterRotationTransform(frame, rotation);
  return { a: rotate.a * sx, b: rotate.b * sx, c: rotate.c * sy, d: rotate.d * sy,
    e: rotate.a * tx + rotate.c * ty + rotate.e, f: rotate.b * tx + rotate.d * ty + rotate.f };
}

/**
 * Offsets a text story inside its frame for the text body's vertical anchor.
 *
 * A fixed frame reports the frame height as the story height, so the content
 * height is read from where the story's blocks end.
 *
 * @param available - Text-area height inside the frame insets.
 * @param story - Measured story in the drawing's local coordinates.
 * @param anchor - Vertical anchor of the text body; absent means top.
 * @returns Downward offset, zero when the story fills or overflows the frame.
 */
export function resolveQuireDrawingTextAnchorOffset(
  available: number,
  story: QuireDrawingTextLayoutBox,
  anchor: "top" | "center" | "bottom" | undefined
): number {
  if (anchor !== "center" && anchor !== "bottom") return 0;
  const bottom = Math.max(story.rect.y, ...(story.children ?? []).map((child) => child.rect.y + child.rect.height));
  const free = Math.max(0, available - (bottom - story.rect.y));
  return anchor === "center" ? free / 2 : free;
}

/**
 * Projects local story geometry into the accepted drawing frame.
 *
 * @param frame - Accepted outer drawing rectangle in document coordinates.
 * @param story - Story layout measured locally, possibly one continuation.
 * @param geometry - Inner size, alignment, and transform supplied by the drawing.
 * @returns Translation and optional affine paint geometry for the occurrence.
 */
export function projectQuireDrawingTextGeometry(
  frame: QuireRect, story: QuireDrawingTextLayoutBox, geometry: QuireDrawingTextFrameGeometry
) {
  const { insets, verticalAlignment, rotation } = geometry;
  const x = frame.x + insets.left;
  const y = frame.y + insets.top;
  const offset = resolveQuireDrawingTextAnchorOffset(frame.height - insets.top - insets.bottom, story, verticalAlignment);
  const translation = { dx: x - story.rect.x, dy: y - story.rect.y + offset };
  const rect = { ...story.rect, x: story.rect.x + translation.dx, y: story.rect.y + translation.dy };
  const paintTransform = geometry.fitFrame === true
    ? createQuireDrawingTextFitTransform(rect, { x, y, width: geometry.width, height: geometry.height },
        rotation, geometry.flipHorizontal, geometry.flipVertical)
    : rotation % 360 === 0 ? undefined : createQuireCenterRotationTransform(frame, rotation);
  const paintBounds = paintTransform === undefined ? undefined
    : resolveQuirePointBounds(resolveQuireRectCorners(rect).map(point => transformQuirePoint(point, paintTransform)));
  return { translation, paintTransform, paintBounds };
}
