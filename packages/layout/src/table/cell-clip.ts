import type { QuireRect } from "@quirekit/renderer";

/**
 * Resolves the rectangle that clips a table cell's text and inline objects.
 *
 * Word cuts cell content at the cell's border sideways and at the content band (inside the top and bottom
 * margins) vertically; text and inline pictures share this one rectangle, floating objects are not clipped.
 *
 * @param cellRect - Cell border rectangle in document coordinates.
 * @param contentRect - Cell content rectangle in document coordinates.
 * @returns Clip rectangle in document coordinates.
 */
export function resolveQuireTableCellClip(cellRect: QuireRect, contentRect: QuireRect): QuireRect {
  return { x: cellRect.x, y: contentRect.y, width: cellRect.width, height: contentRect.height };
}
