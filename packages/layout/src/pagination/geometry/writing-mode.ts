import { intersectQuireRects, type QuireRect } from "@quirekit/renderer";
import { mapQuirePhysicalRect, resolveQuireWritingModeFrame } from "../../writing-mode/frame";
import type { QuireWritingModeFrame } from "../../writing-mode/types";

/**
 * Resolves the quarter turn of a page with vertical body text.
 *
 * The page's body rectangle is logical and shares the physical body's top-left,
 * so the physical body is the same rectangle with width and height swapped.
 *
 * @param page - Page body rectangle and writing mode.
 * @param page.bodyRect - Logical body rectangle in document coordinates.
 * @param page.writingMode - Vertical mode, or undefined for a horizontal page.
 * @returns Frame mapping the logical body onto the physical page, or undefined for horizontal pages.
 */
export function resolveQuirePageWritingModeFrame(page: {
  readonly bodyRect: QuireRect;
  readonly writingMode?: "vertical-rl" | undefined;
}): QuireWritingModeFrame | undefined {
  if (page.writingMode === undefined) return undefined;
  const { x, y, width, height } = page.bodyRect;
  return resolveQuireWritingModeFrame({ x, y, width: height, height: width }, page.writingMode);
}

/**
 * Adds to a clip window the part over each vertical page in logical coordinates,
 * where that page's body content is laid out before its quarter turn.
 *
 * @param clipRects - Clip window in document coordinates, or undefined for no clipping.
 * @param pages - Pages with their rectangles and writing modes.
 * @returns The window, extended over the logical bodies of the vertical pages it reaches.
 */
export function addQuirePageTurnClipRects(
  clipRects: readonly QuireRect[] | undefined,
  pages: readonly { readonly pageRect: QuireRect; readonly bodyRect: QuireRect; readonly writingMode?: "vertical-rl" | undefined }[]
): readonly QuireRect[] | undefined {
  const added = clipRects === undefined ? [] : pages.flatMap((page) => {
    const frame = resolveQuirePageWritingModeFrame(page);
    return frame === undefined ? [] : clipRects.flatMap((clip) => {
      const part = intersectQuireRects(clip, page.pageRect);
      return part === null ? [] : [mapQuirePhysicalRect(frame, part)];
    });
  });
  return added.length === 0 ? clipRects : [...clipRects!, ...added];
}
