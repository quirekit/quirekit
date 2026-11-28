import { resolveGeometryValue } from "./formulas";
import { evaluateGuideList } from "./guides";
import { resolveGeometryPath } from "./paths";
import type { DrawingCustomGeometry, DrawingGeometryPoint, DrawingGeometrySegment, ResolvedDrawingGeometry, ResolvedDrawingPath } from "./types";

const maxGuides = 4096;
const maxPaths = 256;
const maxCommands = 10000;

/**
 * Resolves a geometry program authored inside a document at one extent.
 * Guides are evaluated in the shape frame; each path keeps its own coordinate
 * space, which callers scale from the path extent to the drawing frame.
 * @param geometry - Adjustments, guides, text rectangle and paths read from the source.
 * @param width - Shape width, allowing one zero axis.
 * @param height - Shape height, allowing one zero axis.
 * @returns Numeric paths and normalized text rectangle.
 * @throws RangeError for an invalid extent, an oversized program, an unknown operator or an undefined name.
 */
export function resolveDrawingCustomGeometry(geometry: DrawingCustomGeometry, width: number, height: number): ResolvedDrawingGeometry {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 0 || height < 0 || (width === 0 && height === 0)) {
    throw new RangeError("Invalid drawing extent.");
  }
  const guideCount = geometry.adjustments.length + geometry.guides.length;
  if (geometry.paths.length === 0 || geometry.paths.length > maxPaths || guideCount > maxGuides
    || geometry.paths.some(path => path.commands.length === 0 || path.commands.length > maxCommands)) {
    throw new RangeError("Unsupported custom drawing geometry.");
  }
  // A collapsed axis still needs a finite domain, as for preset lines; the
  // caller projects that domain back onto the zero-width or zero-height frame.
  const domainWidth = width === 0 ? 1 : width, domainHeight = height === 0 ? 1 : height;
  const values = evaluateGuideList(geometry.adjustments, geometry.guides, domainWidth, domainHeight);
  const [left, top, right, bottom] = (geometry.textRect ?? ["l", "t", "r", "b"]).map(token => resolveGeometryValue(token, values));
  return {
    paths: geometry.paths.map(path => collapseZeroExtent(resolveGeometryPath(path, values))),
    textRect: { left: left! / domainWidth, top: top! / domainHeight, right: right! / domainWidth, bottom: bottom! / domainHeight },
  };
}

/**
 * A path declared with a zero extent draws every coordinate on that axis at zero.
 * @param path - Resolved path in its declared coordinate space.
 * @returns The same path with a unit extent and zeroed coordinates on each collapsed axis.
 */
function collapseZeroExtent(path: ResolvedDrawingPath): ResolvedDrawingPath {
  if (path.width > 0 && path.height > 0) return path;
  if (path.width < 0 || path.height < 0) throw new RangeError("Invalid drawing path extent.");
  const sx = path.width === 0 ? 0 : 1, sy = path.height === 0 ? 0 : 1;
  /** @param point - Path-local point. @returns Point with collapsed axes at zero. */
  const scale = (point: DrawingGeometryPoint): DrawingGeometryPoint => ({ x: point.x * sx, y: point.y * sy });
  const segments = path.segments.map((segment): DrawingGeometrySegment => {
    switch (segment.kind) {
      case "close-path": return segment;
      case "bezier-curve-to": return { ...segment, control1: scale(segment.control1), control2: scale(segment.control2), point: scale(segment.point) };
      case "quadratic-curve-to": return { ...segment, control: scale(segment.control), point: scale(segment.point) };
      default: return { ...segment, point: scale(segment.point) };
    }
  });
  return { ...path, width: path.width || 1, height: path.height || 1, segments };
}
