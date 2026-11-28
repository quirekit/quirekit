import type { DrawingLineEnd, DrawingShapePoint, DrawingShapeSegment } from "../model/types";
import { resolveDrawingLineEnd } from "./resolve";
import type { DrawingLineEndMarker } from "./types";

/** Two points in CSS pixels: markers on thinner lines are sized as if the line were this wide. */
const minimumLineWidth = 2 * 96 / 72;

/** @param segment - Path operation. @returns Its end point, or undefined for a close. */
function endOf(segment: DrawingShapeSegment | undefined): DrawingShapePoint | undefined {
  return segment === undefined || segment.kind === "close-path" ? undefined : segment.point;
}

/** @param segment - Segment at an endpoint. @param start - Whether the endpoint is the segment's start. @param origin - Endpoint. @returns Nearest distinct inner point along the segment. */
function innerPoint(segment: DrawingShapeSegment, start: boolean, origin: DrawingShapePoint): DrawingShapePoint | undefined {
  const candidates = segment.kind === "bezier-curve-to" ? (start ? [segment.control1, segment.control2, segment.point] : [segment.control2, segment.control1])
    : segment.kind === "quadratic-curve-to" ? (start ? [segment.control, segment.point] : [segment.control]) : segment.kind === "close-path" ? [] : [segment.point];
  return candidates.find(point => Math.hypot(point.x - origin.x, point.y - origin.y) > 1e-9);
}

/**
 * Adds the stroke's head and tail markers to one open path in paint coordinates, shortening
 * straight end segments so a wide line's end face stays inside the marker.
 * @param segments - Path operations already projected to paint coordinates.
 * @param stroke - Stroke carrying the markers; ends set to undefined are skipped.
 * @param lineWidth - Painted line width.
 * @returns Possibly shortened operations and the markers to paint over them.
 */
export function applyDrawingLineEnds(segments: readonly DrawingShapeSegment[], stroke: { readonly headEnd?: DrawingLineEnd | undefined; readonly tailEnd?: DrawingLineEnd | undefined },
  lineWidth: number): { segments: DrawingShapeSegment[], markers: DrawingLineEndMarker[] } {
  const result = [...segments], markers: DrawingLineEndMarker[] = [];
  if (segments.some(segment => segment.kind === "close-path") || segments.length < 2) return { segments: result, markers };
  /** @param end - Marker definition. @param tip - Endpoint. @param inner - Inner neighbour. @param name - Which end. @param shortened - Index of the straight segment to shorten. @param anchor - Point the shortened segment runs from. */
  const place = (end: DrawingLineEnd, tip: DrawingShapePoint, inner: DrawingShapePoint | undefined, name: "head" | "tail", shortened: number, anchor: DrawingShapePoint | undefined): void => {
    const length = inner === undefined ? 0 : Math.hypot(tip.x - inner.x, tip.y - inner.y);
    if (inner === undefined || length <= 1e-9) return;
    const marker = resolveDrawingLineEnd(end, { tip, direction: { x: (tip.x - inner.x) / length, y: (tip.y - inner.y) / length }, lineWidth, minimumLineWidth });
    const points = marker.segments.flatMap(segment => segment.kind === "close-path" ? [] : segment.kind === "bezier-curve-to" ? [segment.control1, segment.control2, segment.point] : [segment.point]);
    const pad = marker.paint === "stroke" ? lineWidth : 0, xs = points.map(point => point.x), ys = points.map(point => point.y);
    const left = Math.min(...xs) - pad, top = Math.min(...ys) - pad;
    markers.push({ end: name, segments: marker.segments, paint: marker.paint, bounds: { x: left, y: top, width: Math.max(...xs) + pad - left, height: Math.max(...ys) + pad - top } });
    const target = result[shortened]!;
    if (marker.inset <= 0 || anchor === undefined || (target.kind !== "line-to" && target.kind !== "move-to")) return;
    const span = Math.hypot(tip.x - anchor.x, tip.y - anchor.y), t = Math.min(marker.inset, span / 2) / span;
    result[shortened] = { kind: target.kind, point: { x: tip.x + (anchor.x - tip.x) * t, y: tip.y + (anchor.y - tip.y) * t } };
  };
  const first = endOf(result[0])!, last = result.length - 1, end = endOf(result[last])!, previous = endOf(result[last - 1]);
  if (stroke.headEnd) place(stroke.headEnd, first, innerPoint(result[1]!, true, first), "head", 0, result[1]!.kind === "line-to" ? endOf(result[1]) : undefined);
  if (stroke.tailEnd) place(stroke.tailEnd, end, innerPoint(result[last]!, false, end) ?? previous, "tail", last, result[last]!.kind === "line-to" ? previous : undefined);
  return { segments: result, markers };
}
