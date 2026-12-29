import { applyDrawingLineEnds, projectDrawingFramePoint, resolveDrawingPaintEffects, type DrawingPayload, type DrawingShapeSegment } from "@quirekit/drawing-geometry";
import type { QuirePathCommand, QuirePoint, QuireRect } from "@quirekit/renderer";
import { createWordDrawingBoxStyle } from "../../layout/engine/inline/source-capability/drawing/appearance";
import { resolveWordDrawingGeometry } from "./resolve";
import { resolveDrawingPathFill } from "./fill";

/**
 * Resolves geometry, scales each path, then applies the drawing transform once.
 * @param drawing - Canonical drawing payload.
 * @param rect - Accepted or transient drawing frame in paint coordinates.
 * @param id - Retained product identity prefix.
 * @returns Portable paths with conservative transformed paint bounds.
 */
export function createQuireWordShapePaintCommands(drawing: DrawingPayload, rect: QuireRect, id: string): readonly QuirePathCommand[] {
  const { paths } = resolveWordDrawingGeometry(drawing, rect.width, rect.height), { stroke: source } = drawing.appearance;
  // Line ends belong to the first and last stroked open paths.
  const stroked = paths.flatMap((path, index) => path.stroke && source.kind !== "none" ? [index] : []);
  return paths.flatMap((path, index): QuirePathCommand[] => {
    const style = createWordDrawingBoxStyle({ ...drawing.appearance, fill: { ...drawing.appearance.fill,
      color: resolveDrawingPathFill(drawing.appearance.fill.color, path.fillMode) } }), stroke = style.stroke, points: QuirePoint[] = [];
    const { shadowOverflow, ...effects } = resolveDrawingPaintEffects(drawing.appearance, drawing.transform, rect, path);
    // Path coordinates belong to the producer; frame coordinates belong to layout.
    /** @param point - Path-local point. @returns Final paint coordinate. */
    const project = (point: QuirePoint): QuirePoint => (points.push(projectDrawingFramePoint(rect, drawing.transform,
      { x: point.x * rect.width / path.width, y: point.y * rect.height / path.height })), points.at(-1)!);
    const { segments, markers } = applyDrawingLineEnds(path.segments.map(segment => transformSegment(segment, project)), { headEnd: index === stroked[0]
      ? source.headEnd : undefined, tailEnd: index === stroked.at(-1) ? source.tailEnd : undefined }, stroke?.width ?? 1);
    const expansion = (path.stroke ? (stroke?.width ?? 0) / 2 : 0) + shadowOverflow, paint = stroke?.color ?? "transparent";
    const xs = points.map(point => point.x), ys = points.map(point => point.y), left = Math.min(...xs) - expansion, top = Math.min(...ys) - expansion;
    return [{ id: `${id}:path:${index}`, kind: "path", segments,
      rect: { x: left, y: top, width: Math.max(...xs) + expansion - left, height: Math.max(...ys) + expansion - top },
      ...(path.fill && drawing.appearance.fill.kind !== "none" && style.fill !== undefined ? { fillStyle: style.fill,
        ...(effects.fillGradient ? { fillGradient: effects.fillGradient } : {}), ...(effects.fillPattern ? { fillPattern: effects.fillPattern } : {}) } : {}),
      ...(path.stroke && drawing.appearance.stroke.kind !== "none" && stroke ? {
        strokeStyle: stroke.color, lineWidth: stroke.width ?? 1, ...(effects.strokeCompound ? { strokeCompound: effects.strokeCompound } : {}),
        ...(stroke.lineDash === undefined ? {} : { lineDash: stroke.lineDash })
      } : {}), ...(effects.shadow ? { shadow: effects.shadow } : {})
    }, ...markers.map((marker): QuirePathCommand => ({ id: `${id}:path:${index}:${marker.end}`, kind: "path", segments: marker.segments, rect: marker.bounds,
      ...(marker.paint === "fill" ? { fillStyle: paint } : { strokeStyle: paint, lineWidth: stroke?.width ?? 1, lineJoin: "round", lineCap: "round" }) }))];
  });
}

/**
 * Advertises path and stroke overflow so retained paint is never clipped to the frame.
 * @param drawing - Canonical source drawing.
 * @returns Physical overflow around its untransformed local frame.
 */
export function resolveQuireWordShapeVisualOverflow(drawing: DrawingPayload): Readonly<{ top: number; right: number; bottom: number; left: number }> {
  const { width, height } = drawing.extent;
  const commands = createQuireWordShapePaintCommands(drawing, { x: 0, y: 0, width, height }, "bounds");
  return {
    left: Math.max(0, ...commands.map(command => -command.rect.x)),
    top: Math.max(0, ...commands.map(command => -command.rect.y)),
    right: Math.max(0, ...commands.map(command => command.rect.x + command.rect.width - width)),
    bottom: Math.max(0, ...commands.map(command => command.rect.y + command.rect.height - height))
  };
}

/** @param segment - Numeric source operation. @param project - Coordinate projection. @returns Transformed operation. */
function transformSegment(segment: DrawingShapeSegment, project: (point: QuirePoint) => QuirePoint): DrawingShapeSegment {
  if (segment.kind === "close-path") return segment;
  if (segment.kind === "bezier-curve-to") return { ...segment, point: project(segment.point), control1: project(segment.control1), control2: project(segment.control2) };
  if (segment.kind === "quadratic-curve-to") return { ...segment, point: project(segment.point), control: project(segment.control) };
  return { ...segment, point: project(segment.point) };
}
