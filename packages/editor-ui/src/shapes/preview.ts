import { resolveDrawingPreset } from "@quirekit/drawing-geometry";
import type { DrawingGeometryPoint, DrawingGeometrySegment, DrawingPresetName } from "@quirekit/drawing-geometry";
import { readDrawingPreviewBoundsPoints } from "./bounds";
import type { EditorUIShapePreview } from "./types";

/**
 * Projects the same geometry used on the page into a scale-independent thumbnail.
 * @param preset - Supported standard identity.
 * @returns SVG paths and bounds, including out-of-frame callout leaders.
 */
export function createDrawingShapePreview(preset: DrawingPresetName): EditorUIShapePreview {
  const geometry = resolveDrawingPreset(preset, 100, 80);
  const points: DrawingGeometryPoint[] = [];
  const paths = geometry.paths.filter(path => path.stroke).map(path => {
    points.push(...readDrawingPreviewBoundsPoints(path.segments).map(value => ({
      x: value.x * 100 / path.width, y: value.y * 80 / path.height
    })));
    /** @param value - Path-local point. @returns Thumbnail-frame coordinate text. */
    const point = (value: DrawingGeometryPoint): string => {
      const projected = { x: value.x * 100 / path.width, y: value.y * 80 / path.height };
      return `${projected.x.toFixed(3)} ${projected.y.toFixed(3)}`;
    };
    /** @param segment - Evaluated operation. @returns SVG path fragment. */
    const operation = (segment: DrawingGeometrySegment): string => {
      if (segment.kind === "close-path") return "Z";
      if (segment.kind === "bezier-curve-to") return `C${point(segment.control1)} ${point(segment.control2)} ${point(segment.point)}`;
      if (segment.kind === "quadratic-curve-to") return `Q${point(segment.control)} ${point(segment.point)}`;
      return `${segment.kind === "move-to" ? "M" : "L"}${point(segment.point)}`;
    };
    // Suppress catalog fill without outlining the invisible fill-only backgrounds.
    return { d: path.segments.map(operation).join(" "), stroke: true, fill: false };
  });
  const x = Math.min(0, ...points.map(point => point.x)), y = Math.min(0, ...points.map(point => point.y));
  const width = Math.max(100, ...points.map(point => point.x)) - x;
  const height = Math.max(80, ...points.map(point => point.y)) - y;
  const margin = Math.max(width, height) * 0.08;
  return { paths, viewBox: `${x - margin} ${y - margin} ${width + margin * 2} ${height + margin * 2}` };
}
