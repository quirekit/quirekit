import type { QuireRect } from "@quirekit/renderer";
import { resolveQuireBorderLineBand, resolveQuireBorderLines } from "../../border-line/lines";
import type { QuireBorderLine } from "../../border-line/types";
import type { QuireBorderBoxEdge, QuireBorderBoxEdges, QuireBorderBoxSide, QuireBorderBoxStroke } from "./types";

/**
 * Resolves the strokes of a box's borders. Each border keeps its distance from the box, and each of its lines reaches
 * the outer edge of the matching line of the adjoining borders so the corners close line by line.
 *
 * @param edges - Painted borders.
 * @param rect - Box the distances are measured from.
 * @returns Strokes in top, bottom, left, right order; a compound border lists its lines from the box outwards.
 */
export function resolveQuireBorderBoxStrokes(edges: QuireBorderBoxEdges, rect: QuireRect): QuireBorderBoxStroke[] {
  const strokes: QuireBorderBoxStroke[] = [];
  for (const side of ["top", "bottom", "left", "right"] as const) {
    const edge = edges[side];
    if (!edge) continue;
    const lines = borderLines(edge, side);
    lines.forEach((line, index) => {
      strokes.push({ side, ...(lines.length > 1 ? { ring: index } : {}), ...centerline(side, edges, rect, edge, line, index),
        lineWidth: line.width, ...(edge.strokeStyle === undefined ? {} : { strokeStyle: edge.strokeStyle }),
        ...dashOf(edge.style, line.width) });
    });
  }
  return strokes;
}

/**
 * Resolves how far a border reaches across its line, without its distance from the box.
 *
 * @param edge - Border.
 * @returns Width of all its lines and gaps.
 */
export function resolveQuireBorderBoxEdgeWidth(edge: Pick<QuireBorderBoxEdge, "lineWidth"> & { readonly style?: string | undefined }): number {
  return resolveQuireBorderLineBand(edge.style, edge.lineWidth);
}

/**
 * Resolves the distance from a box to the outer edge of one of its borders.
 *
 * @param edge - Border, if any.
 * @returns Its distance from the box plus its width; zero without a border.
 */
export function resolveQuireBorderBoxOuterExtent(
  edge: (Pick<QuireBorderBoxEdge, "lineWidth" | "space"> & { readonly style?: string | undefined }) | undefined
): number {
  return edge === undefined ? 0 : edge.space + resolveQuireBorderBoxEdgeWidth(edge);
}

/**
 * Orders a border's lines from the box outwards: style names list them that way on the top and left sides, and inwards
 * on the bottom and right sides.
 *
 * @param edge - Border.
 * @param side - Side the border is on.
 * @returns Lines from the box outwards.
 */
function borderLines(edge: Pick<QuireBorderBoxEdge, "lineWidth"> & { readonly style?: string | undefined }, side: QuireBorderBoxSide): readonly QuireBorderLine[] {
  const lines = resolveQuireBorderLines(edge.style, edge.lineWidth);
  if (lines.length === 1 || side === "top" || side === "left") return lines;
  const band = resolveQuireBorderLineBand(edge.style, edge.lineWidth);
  return lines.map(line => ({ start: band - line.start - line.width, width: line.width })).reverse();
}

/**
 * Resolves one line's centerline, extended through the matching lines of the adjoining borders.
 *
 * @param side - Side. @param edges - All borders. @param rect - Box. @param edge - The side's border.
 * @param line - The line. @param index - Line index from the box outwards.
 * @returns Centerline endpoints.
 */
function centerline(side: QuireBorderBoxSide, edges: QuireBorderBoxEdges, rect: QuireRect, edge: QuireBorderBoxEdge,
  line: QuireBorderLine, index: number): Pick<QuireBorderBoxStroke, "from" | "to"> {
  const offset = edge.space + line.start + line.width / 2;
  // Missing neighbours leave the box's own interval.
  const left = rect.x - extent(edges.left, "left", index);
  const right = rect.x + rect.width + extent(edges.right, "right", index);
  const top = rect.y - extent(edges.top, "top", index);
  const bottom = rect.y + rect.height + extent(edges.bottom, "bottom", index);
  if (side === "top" || side === "bottom") {
    const y = side === "top" ? rect.y - offset : rect.y + rect.height + offset;
    return { from: { x: left, y }, to: { x: right, y } };
  }
  const x = side === "left" ? rect.x - offset : rect.x + rect.width + offset;
  return { from: { x, y: top }, to: { x, y: bottom } };
}

/**
 * @param edge - Adjoining border, if any. @param side - Its side. @param index - Line index from the box outwards.
 * @returns Distance from the box to the outer edge of the adjoining border's matching line, or of its outermost line.
 */
function extent(edge: QuireBorderBoxEdge | undefined, side: QuireBorderBoxSide, index: number): number {
  if (!edge) return 0;
  const lines = borderLines(edge, side);
  const line = lines[Math.min(index, lines.length - 1)]!;
  return edge.space + line.start + line.width;
}

/** @param style - Border style. @param width - Stroke width. @returns Dash pattern and cap of the style. */
function dashOf(style: string, width: number): Pick<QuireBorderBoxStroke, "lineDash" | "lineCap"> {
  if (style === "dotted") return { lineDash: [width, width * 2], lineCap: "round" };
  if (style === "dashSmallGap" || style === "dashed") return { lineDash: [width * 4, width * 2] };
  if (style === "dotDash") return { lineDash: [width, width * 2, width * 4, width * 2] };
  if (style === "dotDotDash") return { lineDash: [width, width * 2, width, width * 2, width * 4, width * 2] };
  return {};
}
