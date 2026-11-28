import type { DrawingPayload } from "../model/types";
import type { DrawingFrameRect } from "./types";

/** Space a painted drawing reaches beyond each edge of its frame. */
export interface DrawingOverflow {
  /** Extent above the frame. */ readonly top: number;
  /** Extent right of the frame. */ readonly right: number;
  /** Extent below the frame. */ readonly bottom: number;
  /** Extent left of the frame. */ readonly left: number;
}

/** Outline of a picture painted as a rectangle shape around its frame. */
export interface DrawingOutsideOutline<Picture = unknown> {
  /** Rectangle drawing carrying only the picture's stroke. */
  readonly drawing: DrawingPayload<Picture>;
  /** Distance the outline frame lies outside the picture frame on every side. */
  readonly outset: number;
}

/**
 * Derives the outline Word paints around a picture.
 *
 * Word draws a picture's line entirely outside the picture: the stroke is
 * centered on the frame grown by half the line width, whatever the line
 * alignment, and it does not change the picture's layout box.
 *
 * @param drawing - Picture drawing.
 * @returns Rectangle drawing and outset, or undefined without a visible line.
 */
export function resolveDrawingOutsideOutline<Picture>(
  drawing: DrawingPayload<Picture>
): DrawingOutsideOutline<Picture> | undefined {
  const stroke = drawing.appearance.stroke;
  if (stroke.kind === "none" || stroke.width <= 0) return undefined;
  const outset = stroke.width / 2;
  return {
    drawing: {
      ...drawing,
      geometry: { kind: "preset", preset: "rect" },
      extent: { width: drawing.extent.width + stroke.width, height: drawing.extent.height + stroke.width },
      appearance: { fill: { kind: "none", color: null, opacity: 1 }, stroke }
    },
    outset
  };
}

/**
 * Grows a frame by one distance on every side.
 *
 * @param rect - Frame rectangle.
 * @param outset - Distance added on each side.
 * @returns Grown rectangle sharing the frame's center.
 */
export function outsetDrawingFrameRect(rect: DrawingFrameRect, outset: number): DrawingFrameRect {
  return { x: rect.x - outset, y: rect.y - outset, width: rect.width + outset * 2, height: rect.height + outset * 2 };
}

/**
 * Combines paint overflows, the second measured from a frame grown by `outset`.
 *
 * @param base - Overflow of the picture itself, if any.
 * @param outer - Overflow of the outline around its own grown frame, if any.
 * @param outset - Distance the outline frame lies outside the picture frame.
 * @returns Largest overflow on each side, or undefined when nothing overflows.
 */
export function mergeDrawingOverflow(
  base: DrawingOverflow | undefined,
  outer: DrawingOverflow | undefined,
  outset: number
): DrawingOverflow | undefined {
  if (outer === undefined) return base;
  const side = (key: keyof DrawingOverflow) => Math.max(base?.[key] ?? 0, outer[key] + outset);
  return { top: side("top"), right: side("right"), bottom: side("bottom"), left: side("left") };
}
