import type { MindMapRelation } from "@quirekit/mind-map";
import { routeAnnotationRelation, type AnnotationPoint } from "./placement";
import type { AnnotationBounds } from "./types";

/** A relation's cubic curve in world units, with the edges it attaches to. */
export interface AnnotationRelationCurve {
  /** Start on the source edge. */ readonly start: AnnotationPoint;
  /** Handle belonging to the start. */ readonly startControl: AnnotationPoint;
  /** Handle belonging to the end. */ readonly endControl: AnnotationPoint;
  /** End on the target edge, where the arrow points. */ readonly end: AnnotationPoint;
  /** Caption anchor on the curve. */ readonly caption: AnnotationPoint;
  /** Source edge. */ readonly fromSide: NonNullable<MindMapRelation["fromSide"]>;
  /** Target edge, absent while the target is a bare point. */ readonly toSide?: MindMapRelation["toSide"];
}

/**
 * Resolves a relation's curve. Fixed edges and handles win; otherwise the route avoids other topics and
 * its quadratic curve is raised to the equivalent cubic, so drawing and handle editing share one form.
 * @param item - Relation fields that shape the curve. @param source - Source topic. @param target - Target topic or bare point.
 * @param obstacles - Other topics. @param caption - Estimated caption box, or null.
 * @returns Cubic curve and attached edges.
 */
export function annotationRelationCurve(item: Pick<MindMapRelation, "fromSide" | "toSide" | "controls">, source: AnnotationBounds,
  target: AnnotationBounds, obstacles: readonly AnnotationBounds[], caption: { width: number; height: number } | null): AnnotationRelationCurve {
  const sides = { ...(item.fromSide ? { from: item.fromSide } : {}), ...(item.toSide ? { to: item.toSide } : {}) };
  const route = routeAnnotationRelation(source, target, item.controls ? [] : obstacles, caption, sides);
  const { start, end } = route;
  const startControl = item.controls ? { x: source.x + source.width / 2 + item.controls[0].x, y: source.y + source.height / 2 + item.controls[0].y }
    : { x: start.x + (route.control.x - start.x) * 2 / 3, y: start.y + (route.control.y - start.y) * 2 / 3 };
  const endControl = item.controls ? { x: target.x + target.width / 2 + item.controls[1].x, y: target.y + target.height / 2 + item.controls[1].y }
    : { x: end.x + (route.control.x - end.x) * 2 / 3, y: end.y + (route.control.y - end.y) * 2 / 3 };
  const caption_ = item.controls ? cubicPoint(start, startControl, endControl, end, 0.5) : route.caption;
  return { start, startControl, endControl, end, caption: caption_, fromSide: route.fromSide, ...(route.toSide ? { toSide: route.toSide } : {}) };
}

/** @param a - Start. @param b - Start handle. @param c - End handle. @param d - End. @param t - Parameter. @returns Point on the cubic curve. */
export function cubicPoint(a: AnnotationPoint, b: AnnotationPoint, c: AnnotationPoint, d: AnnotationPoint, t: number): AnnotationPoint {
  const u = 1 - t;
  return { x: u ** 3 * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t ** 3 * d.x,
    y: u ** 3 * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t ** 3 * d.y };
}
