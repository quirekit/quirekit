import type { QuireRect } from "@quirekit/renderer";
import type { QuireBorderBoxEdge, QuireBorderBoxEdges, QuireBorderBoxSide, QuireBorderBoxStroke } from "./types";

type Ring = QuireBorderBoxStroke["ring"];

/**
 * Resolves the strokes of a box's borders. Each border keeps its distance from the box, and its ends reach the
 * outer edges of the adjoining borders so the corners close. A double border is two rings of a third of its width.
 *
 * @param edges - Painted borders.
 * @param rect - Box the distances are measured from.
 * @returns Strokes in top, bottom, left, right order.
 */
export function resolveQuireBorderBoxStrokes(edges: QuireBorderBoxEdges, rect: QuireRect): QuireBorderBoxStroke[] {
  const strokes: QuireBorderBoxStroke[] = [];
  for (const side of ["top", "bottom", "left", "right"] as const) {
    const edge = edges[side];
    if (!edge) continue;
    for (const ring of edge.style === "double" ? ["outer", "inner"] as const : [undefined]) {
      const { lineWidth } = ringOf(edge, ring);
      strokes.push({ side, ...(ring === undefined ? {} : { ring }), ...centerline(side, edges, rect, ring), lineWidth,
        ...(edge.strokeStyle === undefined ? {} : { strokeStyle: edge.strokeStyle }), ...dashOf(edge.style, lineWidth) });
    }
  }
  return strokes;
}

/** @param edge - Border. @param ring - Double-border ring. @returns Stroke width and distance from the box for the ring. */
function ringOf(edge: QuireBorderBoxEdge, ring: Ring): QuireBorderBoxEdge {
  if (edge.style !== "double") return edge;
  const lineWidth = edge.lineWidth / 3;
  return { ...edge, lineWidth, space: edge.space + (ring === "inner" ? 0 : lineWidth * 2) };
}

/** @param side - Side. @param edges - All borders. @param rect - Box. @param ring - Ring. @returns Centerline endpoints. */
function centerline(side: QuireBorderBoxSide, edges: QuireBorderBoxEdges, rect: QuireRect, ring: Ring): Pick<QuireBorderBoxStroke, "from" | "to"> {
  const edge = ringOf(edges[side]!, ring);
  const offset = edge.space + edge.lineWidth / 2;
  // Missing neighbours leave the box's own interval.
  const left = rect.x - extent(edges.left, ring);
  const right = rect.x + rect.width + extent(edges.right, ring);
  const top = rect.y - extent(edges.top, ring);
  const bottom = rect.y + rect.height + extent(edges.bottom, ring);
  if (side === "top" || side === "bottom") {
    const y = side === "top" ? rect.y - offset : rect.y + rect.height + offset;
    return { from: { x: left, y }, to: { x: right, y } };
  }
  const x = side === "left" ? rect.x - offset : rect.x + rect.width + offset;
  return { from: { x, y: top }, to: { x, y: bottom } };
}

/** @param edge - Adjoining border, if any. @param ring - Ring. @returns Distance from the box to its outer edge. */
function extent(edge: QuireBorderBoxEdge | undefined, ring: Ring): number {
  if (!edge) return 0;
  const stroke = ringOf(edge, ring);
  return stroke.space + stroke.lineWidth;
}

/** @param style - Border style. @param width - Stroke width. @returns Dash pattern and cap of the style. */
function dashOf(style: string, width: number): Pick<QuireBorderBoxStroke, "lineDash" | "lineCap"> {
  if (style === "dotted") return { lineDash: [width, width * 2], lineCap: "round" };
  if (style === "dashSmallGap" || style === "dashed") return { lineDash: [width * 4, width * 2] };
  if (style === "dotDash") return { lineDash: [width, width * 2, width * 4, width * 2] };
  if (style === "dotDotDash") return { lineDash: [width, width * 2, width, width * 2, width * 4, width * 2] };
  return {};
}
