import type { QuireRect } from "@quirekit/renderer";
import type { QuirePageBodyRectVariants, QuirePageGeometry } from "./types";

/**
 * Places a section's paper, flow area and margin guides in document coordinates.
 * First-page content limits already refer to absolute positions on a shared sheet.
 * @param geometry - First-page geometry in the section's coordinate space.
 * @param dx - Horizontal displacement in CSS pixels.
 * @param dy - Vertical displacement in CSS pixels.
 * @returns Translated geometry with the same columns and numbering-independent variants.
 */
export function translateQuirePageGeometry(geometry: QuirePageGeometry, dx: number, dy: number): QuirePageGeometry {
  /** @param rect - Section-local rectangle. @returns Rectangle on the placed sheet. */
  const move = (rect: QuireRect): QuireRect => ({ ...rect, x: rect.x + dx, y: rect.y + dy });
  /** @param variants - Optional rectangles by page parity. @returns Translated variants. */
  const moveVariants = (variants: QuirePageBodyRectVariants): QuirePageBodyRectVariants =>
    Object.fromEntries(Object.entries(variants).map(([key, rect]) => [key, rect && move(rect)]));
  return {
    ...geometry,
    pageRect: move(geometry.pageRect),
    bodyRect: move(geometry.bodyRect),
    ...(geometry.bodyRectVariants && { bodyRectVariants: moveVariants(geometry.bodyRectVariants) }),
    ...(geometry.marginRectVariants && { marginRectVariants: moveVariants(geometry.marginRectVariants) })
  };
}
