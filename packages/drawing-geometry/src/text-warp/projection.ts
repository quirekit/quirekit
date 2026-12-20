import type { DrawingGeometryPoint, DrawingGeometrySegment } from "../evaluation/types";
import type { DrawingWarpBox, DrawingWarpGeometry } from "./types";

/**
 * Maps into an envelope using the same fraction of two independent arc lengths.
 * @param geometry - Evaluated boundaries.
 * @param band - Zero-based pair index.
 * @param u - Horizontal fraction of the unwarped text.
 * @param v - Vertical fraction within this band.
 * @returns A point in text-frame coordinates.
 */
export function projectDrawingWarpPoint(geometry: DrawingWarpGeometry, band: number, u: number, v: number): DrawingGeometryPoint {
  const upper = geometry.paths[band * 2], lower = geometry.paths[band * 2 + 1];
  if (geometry.kind !== "envelope" || !Number.isInteger(band) || !upper || !lower) throw new RangeError("Invalid text warp band.");
  const top = upper.at(u), bottom = lower.at(u);
  return { x: top.x + (bottom.x - top.x) * v, y: top.y + (bottom.y - top.y) * v };
}

/**
 * Transforms the points of glyphs that have already been shaped and positioned.
 * The rectangle must cover the whole original text band, including word spacing.
 * @param geometry - Measured envelope.
 * @param band - Zero-based pair index.
 * @param bounds - Source text bounds in the same coordinates as the glyph paths.
 * @param outline - Positioned glyph contours.
 * @returns The mapped contours with their original Bézier degrees and subpaths.
 */
export function projectDrawingWarpOutline(geometry: DrawingWarpGeometry, band: number, bounds: DrawingWarpBox,
  outline: readonly DrawingGeometrySegment[]): DrawingGeometrySegment[] {
  if (!(bounds.width > 0 && bounds.height > 0)) throw new RangeError("Missing text outline bounds.");
  /** @param p - Endpoint or control. @returns Projected local point. */
  const map = (p: DrawingGeometryPoint) => projectDrawingWarpPoint(geometry, band, (p.x - bounds.x) / bounds.width, (p.y - bounds.y) / bounds.height);
  return outline.map(segment => {
    switch (segment.kind) {
      case "close-path": return segment;
      case "quadratic-curve-to": return { kind: segment.kind, point: map(segment.point), control: map(segment.control) };
      case "bezier-curve-to": return { kind: segment.kind, point: map(segment.point), control1: map(segment.control1), control2: map(segment.control2) };
      default: return { kind: segment.kind, point: map(segment.point) };
    }
  });
}
