import type { QuireRect } from "@quirekit/renderer";
import { resolveQuireBorderBoxOuterExtent, resolveQuireBorderBoxStrokes, type QuireBorderBoxEdges } from "../../block-flow/border-box";
import type { QuirePageBorders, QuirePagePaintedBorders } from "./types";

/**
 * Resolves the page borders shown on one page of a section (ISO/IEC 29500-1 §17.6.10). Measured from the page, a
 * border's outer edge sits its distance inside the sheet edge; measured from the text, its inner edge sits its
 * distance outside the page margins.
 *
 * @param borders - Section page borders.
 * @param pageRect - Sheet rectangle.
 * @param marginRect - Rectangle inside the page margins.
 * @param pageIndex - Page index within the section.
 * @returns Strokes for the page, or undefined when the page shows no border.
 */
export function resolveQuirePageBorders(
  borders: QuirePageBorders,
  pageRect: QuireRect,
  marginRect: QuireRect,
  pageIndex: number
): QuirePagePaintedBorders | undefined {
  if (borders.display === "firstPage" ? pageIndex > 0 : borders.display === "notFirstPage" && pageIndex === 0) return undefined;
  const edges: QuireBorderBoxEdges = {
    ...(borders.top === undefined ? {} : { top: borders.top }), ...(borders.right === undefined ? {} : { right: borders.right }),
    ...(borders.bottom === undefined ? {} : { bottom: borders.bottom }), ...(borders.left === undefined ? {} : { left: borders.left })
  };
  if (Object.keys(edges).length === 0) return undefined;
  if (borders.offsetFrom === "text") return { zOrder: borders.zOrder, strokes: resolveQuireBorderBoxStrokes(edges, marginRect) };
  // From the page: the box is the sheet inset by each border's distance and width, and the borders touch it.
  const inset = (side: keyof QuireBorderBoxEdges) => resolveQuireBorderBoxOuterExtent(edges[side]);
  const box = { x: pageRect.x + inset("left"), y: pageRect.y + inset("top"),
    width: pageRect.width - inset("left") - inset("right"), height: pageRect.height - inset("top") - inset("bottom") };
  const touching = Object.fromEntries(Object.entries(edges).map(([side, edge]) => [side, { ...edge, space: 0 }])) as QuireBorderBoxEdges;
  return { zOrder: borders.zOrder, strokes: resolveQuireBorderBoxStrokes(touching, box) };
}
