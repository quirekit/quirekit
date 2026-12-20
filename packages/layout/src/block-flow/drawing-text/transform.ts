import { createQuireCenterRotationTransform, resolveQuirePointBounds, resolveQuireRectCorners,
  transformQuirePoint, type QuireAffineTransform, type QuireRect } from "@quirekit/renderer";
import { resolveQuireWritingModeFrame } from "../../writing-mode/frame";
import type { QuireVerticalWritingMode } from "../../writing-mode/types";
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
  const { insets, verticalAlignment, rotation, writingMode } = geometry;
  const overflow = geometry.preserveInlineExtent ? Math.max(0, story.rect.width - geometry.width) : 0;
  const x = frame.x + insets.left - overflow / 2;
  const y = frame.y + insets.top;
  // A vertical story is laid out horizontally in a logical frame sharing the
  // inner top-left; its block extent is the physical inner width.
  const blockExtent = writingMode === undefined ? frame.height - insets.top - insets.bottom : frame.width - insets.left - insets.right;
  const offset = resolveQuireDrawingTextAnchorOffset(blockExtent, story, verticalAlignment);
  const translation = { dx: x - story.rect.x, dy: y - story.rect.y + offset };
  const rect = { ...story.rect, x: story.rect.x + translation.dx, y: story.rect.y + translation.dy };
  const rotate = rotation % 360 === 0 ? undefined : createQuireCenterRotationTransform(frame, rotation);
  const turn = writingMode === undefined ? undefined
    : resolveQuireWritingModeFrame({ x, y, width: geometry.height, height: geometry.width }, writingMode).toPhysical;
  const paintTransform = geometry.fitFrame === true
    ? createQuireDrawingTextFitTransform(rect, { x, y, width: geometry.width, height: geometry.height },
        rotation, geometry.flipHorizontal, geometry.flipVertical)
    : turn === undefined ? rotate : rotate === undefined ? turn : composeAffine(rotate, turn);
  const paintBounds = paintTransform === undefined ? undefined
    : resolveQuirePointBounds(resolveQuireRectCorners(rect).map(point => transformQuirePoint(point, paintTransform)));
  return { translation, paintTransform, paintBounds };
}

/**
 * @param outer - Transform applied second.
 * @param inner - Transform applied first.
 * @returns `outer ∘ inner`.
 */
function composeAffine(outer: QuireAffineTransform, inner: QuireAffineTransform): QuireAffineTransform {
  return { a: outer.a * inner.a + outer.c * inner.b, b: outer.b * inner.a + outer.d * inner.b,
    c: outer.a * inner.c + outer.c * inner.d, d: outer.b * inner.c + outer.d * inner.d,
    e: outer.a * inner.e + outer.c * inner.f + outer.e, f: outer.b * inner.e + outer.d * inner.f + outer.f };
}

/**
 * Resolves the inner text frame a drawing story is measured in.
 *
 * @param extent - Outer drawing size.
 * @param insets - Frame-to-text distances.
 * @param writingMode - Vertical text flow, if any.
 * @returns Inner size, swapped into the logical frame for vertical text.
 */
export function resolveQuireDrawingTextInnerFrame(
  extent: { readonly width: number; readonly height: number },
  insets: QuireDrawingTextFrameGeometry["insets"],
  writingMode: QuireVerticalWritingMode | undefined
): { readonly width: number; readonly height: number; readonly writingMode?: QuireVerticalWritingMode } {
  const width = Math.max(1, extent.width - insets.left - insets.right);
  const height = Math.max(1, extent.height - insets.top - insets.bottom);
  return writingMode === undefined ? { width, height } : { width: height, height: width, writingMode };
}
