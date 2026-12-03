import { resolveDrawingPreset } from "../evaluation/resolve";
import type { DrawingShapePoint, DrawingShapeSegment } from "../model/types";
import type { DrawingPresetName } from "../presets/types";
import { applyDrawingLineEnds } from "./apply";
import type { DrawingLinePathOptions, ResolvedDrawingLinePath } from "./types";

/** @param value - Local preset segment. @param point - Frame point projection. @returns Segment in the target coordinates. */
function projectSegment(value: DrawingShapeSegment, point: (position: DrawingShapePoint) => DrawingShapePoint): DrawingShapeSegment {
  switch (value.kind) {
    case "close-path": return value;
    case "bezier-curve-to": return { kind: value.kind, point: point(value.point), control1: point(value.control1), control2: point(value.control2) };
    case "quadratic-curve-to": return { kind: value.kind, point: point(value.point), control: point(value.control) };
    default: return { kind: value.kind, point: point(value.point) };
  }
}

/** @param segment - Numeric segment. @returns All points controlling its curve. */
function segmentPoints(segment: DrawingShapeSegment): readonly DrawingShapePoint[] {
  if (segment.kind === "close-path") return [];
  if (segment.kind === "quadratic-curve-to") return [segment.control, segment.point];
  if (segment.kind === "bezier-curve-to") return [segment.control1, segment.control2, segment.point];
  return [segment.point];
}

/** @param preset - An open line or connector preset. @param width - Local horizontal span.
 * @param height - Local vertical span. @param options - Direction, stroke and marker attributes.
 * @returns The common outline for painting, thumbnails and pointer hit testing. */
export function resolveDrawingLinePath(preset: DrawingPresetName, width: number, height: number, options: DrawingLinePathOptions): ResolvedDrawingLinePath {
  const path = resolveDrawingPreset(preset, width, height, options.adjustments).paths[0]!;
  /** @param position - Native coordinates. @returns Reflected local pixels before rotation. */
  const point = (position: DrawingShapePoint): DrawingShapePoint => {
    const x = position.x / path.width * width, y = position.y / path.height * height;
    return { x: options.flipHorizontal ? width - x : x, y: options.flipVertical ? height - y : y };
  };
  const projected: DrawingShapeSegment[] = [];
  let previous: DrawingShapePoint | undefined;
  // Collapsing one axis removes zero-length segments so arrowheads still find their adjacent tangent.
  for (const source of path.segments) {
    const segment = projectSegment(source, point);
    if (segment.kind !== "move-to" && previous && segmentPoints(segment).every(point => point.x === previous!.x && point.y === previous!.y)) continue;
    projected.push(segment);
    if (segment.kind !== "close-path") previous = segment.point;
  }
  const { segments, markers } = applyDrawingLineEnds(projected, options, options.strokeWidth);
  const points = segments.flatMap(segmentPoints), pad = options.strokeWidth / 2;
  const x = Math.min(...points.map(point => point.x - pad), ...markers.map(marker => marker.bounds.x));
  const y = Math.min(...points.map(point => point.y - pad), ...markers.map(marker => marker.bounds.y));
  const right = Math.max(...points.map(point => point.x + pad), ...markers.map(marker => marker.bounds.x + marker.bounds.width));
  const bottom = Math.max(...points.map(point => point.y + pad), ...markers.map(marker => marker.bounds.y + marker.bounds.height));
  return { segments, markers, bounds: { x, y, width: right - x, height: bottom - y } };
}
