import type { DrawingLineEnd, DrawingShapePoint, DrawingShapeSegment } from "../model/types";
import type { DrawingLineEndPlacement, ResolvedDrawingLineEnd } from "./types";

/** Marker size multiples of the effective line width. */
const sizeFactors = { sm: 2, med: 3, lg: 5 } as const;
/** Circle approximation constant for four cubic quarter arcs. */
const kappa = 0.5522847498;

/**
 * Resolves a DrawingML line-end marker at one path endpoint.
 *
 * Width and length are a size class times the line width, with lines thinner than two
 * points sized as two points. Triangle, stealth and arrow put their tip on the endpoint;
 * diamond and oval are centered on it.
 *
 * @param end - Marker type and size classes.
 * @param placement - Endpoint, outward direction and line widths.
 * @returns Marker outline, paint mode and main-line inset.
 */
export function resolveDrawingLineEnd(end: DrawingLineEnd, placement: DrawingLineEndPlacement): ResolvedDrawingLineEnd {
  const base = Math.max(placement.lineWidth, placement.minimumLineWidth);
  const width = sizeFactors[end.width] * base, length = sizeFactors[end.length] * base;
  const { tip, direction } = placement;
  // Local frame: u runs back along the line from the tip, v runs across it.
  const normal = { x: -direction.y, y: direction.x };
  /** @param u - Distance back from the tip. @param v - Offset across the line. @returns Paint coordinate. */
  const at = (u: number, v: number): DrawingShapePoint => ({ x: tip.x - direction.x * u + normal.x * v, y: tip.y - direction.y * u + normal.y * v });
  /** @param points - Polygon corners. @returns Closed outline. */
  const polygon = (...points: DrawingShapePoint[]): DrawingShapeSegment[] => [
    { kind: "move-to", point: points[0]! }, ...points.slice(1).map(point => ({ kind: "line-to" as const, point })), { kind: "close-path" }];
  switch (end.type) {
    // Word ends the shaft where a stealth marker is notched, 0.6 of the length behind the tip.
    case "triangle":
      return { segments: polygon(at(0, 0), at(length, width / 2), at(length, -width / 2)), paint: "fill", inset: length * 0.6 };
    case "stealth":
      return { segments: polygon(at(0, 0), at(length, width / 2), at(length * 0.6, 0), at(length, -width / 2)), paint: "fill", inset: length * 0.6 };
    case "arrow": {
      // The arms are stroked with round joins, so their centre line meets half a line width behind the tip.
      const back = placement.lineWidth / 2;
      return { segments: [{ kind: "move-to", point: at(back + length, width / 2) }, { kind: "line-to", point: at(back, 0) },
        { kind: "line-to", point: at(back + length, -width / 2) }], paint: "stroke", inset: back };
    }
    case "diamond":
      return { segments: polygon(at(-length / 2, 0), at(0, width / 2), at(length / 2, 0), at(0, -width / 2)), paint: "fill", inset: 0 };
    case "oval": {
      const a = length / 2, b = width / 2;
      /** @param u - Along offset. @param v - Across offset. @returns Point relative to the center on the tip. */
      const c = (u: number, v: number) => at(u, v);
      return { segments: [{ kind: "move-to", point: c(-a, 0) },
        { kind: "bezier-curve-to", control1: c(-a, b * kappa), control2: c(-a * kappa, b), point: c(0, b) },
        { kind: "bezier-curve-to", control1: c(a * kappa, b), control2: c(a, b * kappa), point: c(a, 0) },
        { kind: "bezier-curve-to", control1: c(a, -b * kappa), control2: c(a * kappa, -b), point: c(0, -b) },
        { kind: "bezier-curve-to", control1: c(-a * kappa, -b), control2: c(-a, -b * kappa), point: c(-a, 0) },
        { kind: "close-path" }], paint: "fill", inset: 0 };
    }
  }
}
