import type { MindMapAnchorSide } from "@quirekit/mind-map";
import type { AnnotationBounds } from "./types";

/** World point. */
export interface AnnotationPoint {
  /** Horizontal coordinate. */ readonly x: number;
  /** Vertical coordinate. */ readonly y: number;
}

/** Quadratic relation curve and the point its caption is centred above. */
export interface AnnotationRelationRoute {
  /** Start on the source topic's edge. */ readonly start: AnnotationPoint;
  /** Control point. */ readonly control: AnnotationPoint;
  /** End on the target topic's edge, where the arrow points. */ readonly end: AnnotationPoint;
  /** Caption anchor on the curve. */ readonly caption: AnnotationPoint;
  /** Edge of the source topic the curve leaves. */ readonly fromSide: MindMapAnchorSide;
  /** Edge of the target topic the arrow reaches; absent for a bare point. */ readonly toSide?: MindMapAnchorSide;
}

/** Bulges tried in order; the first is the natural one, capped as short curves look. */
const bulges = [90, 160, 240, 320, 420];
/** Curve parameters tried for the caption, from the middle outwards. */
const captionStops = [0.5, 0.4, 0.6, 0.3, 0.7];
/** Clearance kept between a caption or curve and a topic. */
const clearance = 4;

/**
 * Estimates a caption's box before it is drawn: CJK characters at the 14px caption size, Latin narrower.
 * @param lines - Caption lines.
 * @returns Width and height including the backdrop padding.
 */
export function measureAnnotationCaption(lines: readonly string[]): { width: number; height: number } {
  const width = Math.max(...lines.map(line => Array.from(line).reduce((sum, char) => sum + (char.codePointAt(0)! >= 0x2e80 ? 14 : 8), 0)));
  return { width: width + 10, height: lines.length * 19 + 8 };
}

/** Edge midpoint of a topic and the direction a connection leaves it. */
interface AnnotationAnchor extends AnnotationPoint {
  /** Outward normal, horizontal part. */ readonly nx: number;
  /** Outward normal, vertical part. */ readonly ny: number;
  /** Edge, or undefined for a bare point. */ readonly side?: MindMapAnchorSide;
}

/** @param rect - Topic rectangle. @param side - Edge. @returns Midpoint of that edge. */
export function annotationAnchorPoint(rect: AnnotationBounds, side: MindMapAnchorSide): AnnotationPoint {
  return anchors(rect).find(anchor => anchor.side === side)!;
}

/** @param rect - Topic rectangle. @param point - World point, such as the pointer. @returns Edge whose midpoint is nearest the point. */
export function nearestAnnotationSide(rect: AnnotationBounds, point: AnnotationPoint): MindMapAnchorSide {
  return anchors(rect).reduce((best, anchor) => Math.hypot(anchor.x - point.x, anchor.y - point.y) < Math.hypot(best.x - point.x, best.y - point.y) ? anchor : best).side!;
}

/** @param rect - Topic rectangle. @returns Midpoints of its top, right, bottom and left edges. */
function anchors(rect: AnnotationBounds): AnnotationAnchor[] {
  const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
  return [{ x: cx, y: rect.y, nx: 0, ny: -1, side: "top" }, { x: rect.x + rect.width, y: cy, nx: 1, ny: 0, side: "right" },
    { x: cx, y: rect.y + rect.height, nx: 0, ny: 1, side: "bottom" }, { x: rect.x, y: cy, nx: -1, ny: 0, side: "left" }];
}

/**
 * @param anchor - Edge anchor. @param point - Other end.
 * @returns Whether the edge faces the other end, or runs beside it: two stacked topics of different
 * widths still connect side to side, as long as the step back is small against the distance along the edge.
 */
function faces(anchor: AnnotationAnchor, point: AnnotationPoint): boolean {
  const ahead = anchor.nx * (point.x - anchor.x) + anchor.ny * (point.y - anchor.y);
  const along = Math.abs(anchor.ny * (point.x - anchor.x) - anchor.nx * (point.y - anchor.y));
  return ahead >= -along / 2;
}

/**
 * Routes a relation between the nearest suitable edge anchors so its curve and caption stay off
 * other topics.
 *
 * Each topic offers the midpoints of its four edges. A pair is suitable when each edge faces the
 * other end; the curve then leaves both anchors outwards. Candidates combine every suitable pair with
 * bends of growing size on either side, cheapest (shortest chord, smallest bend) first: the first whose
 * curve and caption cover no topic wins, then the first with a clear caption, then the natural route
 * of the nearest pair.
 *
 * @param source - Source topic rectangle.
 * @param target - Target topic rectangle, or a point (zero size) while the target is being chosen.
 * @param obstacles - Other visible topic rectangles.
 * @param caption - Estimated caption box, or null without a caption.
 * @param sides - Edges the user fixed; the other end still picks the edge facing it.
 * @returns Curve and caption anchor.
 */
export function routeAnnotationRelation(source: AnnotationBounds, target: AnnotationBounds, obstacles: readonly AnnotationBounds[],
  caption: { width: number; height: number } | null, sides: { readonly from?: MindMapAnchorSide; readonly to?: MindMapAnchorSide } = {}): AnnotationRelationRoute {
  const starts = anchors(source).filter(anchor => !sides.from || anchor.side === sides.from);
  const ends = (target.width || target.height ? anchors(target) : [{ x: target.x, y: target.y, nx: 0, ny: 0 }])
    .filter(anchor => !sides.to || anchor.side === sides.to);
  const pairs = starts.flatMap(start => ends.map(end => ({ start, end })))
    .filter(({ start, end }) => faces(start, end) && (end.nx === 0 && end.ny === 0 || faces(end, start)));
  const usable = (pairs.length ? pairs : starts.flatMap(start => ends.map(end => ({ start, end }))))
    .map(pair => ({ ...pair, chord: Math.max(1, Math.hypot(pair.end.x - pair.start.x, pair.end.y - pair.start.y)) }))
    .sort((a, b) => a.chord - b.chord);
  /** @param pair - Anchors. @param bulge - Bend toward the left of the chord, negative for the right. @param stop - Caption's curve parameter. @returns Route. */
  const route = (pair: (typeof usable)[number], bulge: number, stop: number): AnnotationRelationRoute => {
    const { start, end, chord } = pair, dx = end.x - start.x, dy = end.y - start.y;
    const control = { x: (start.x + end.x) / 2 - dy / chord * bulge, y: (start.y + end.y) / 2 + dx / chord * bulge };
    return { start: { x: start.x, y: start.y }, control, end: { x: end.x, y: end.y }, caption: curvePoint(start, control, end, stop),
      fromSide: start.side!, ...(end.side ? { toSide: end.side } : {}) };
  };
  /** @param pair - Anchors. @param control - Control point. @returns Whether the curve leaves both anchors outwards. */
  const outward = (pair: (typeof usable)[number], control: AnnotationPoint) =>
    pair.start.nx * (control.x - pair.start.x) + pair.start.ny * (control.y - pair.start.y) > 0
    && (pair.end.nx * (control.x - pair.end.x) + pair.end.ny * (control.y - pair.end.y) > 0 || pair.end.nx === 0 && pair.end.ny === 0);
  const blocked = obstacles.map(rect => inflate(rect, clearance));
  /** @param candidate - Route. @returns Whether its caption box covers no topic. */
  const captionClear = (candidate: AnnotationRelationRoute) => caption === null
    || !blocked.some(rect => overlaps(rect, captionBox(candidate.caption.x, relationBaseline(candidate.caption.y, caption), caption)));
  /** @param candidate - Route. @returns Whether the curve passes no topic. */
  const curveClear = (candidate: AnnotationRelationRoute) => Array.from({ length: 25 }, (_, index) => curvePoint(candidate.start, candidate.control, candidate.end, index / 24))
    .every(point => !blocked.some(rect => contains(rect, point)));
  const shapes = usable.flatMap(pair => {
    const natural = Math.min(90, pair.chord / 3);
    return [natural, ...bulges.filter(bulge => bulge > natural)].flatMap(bulge => [bulge, -bulge])
      .map(bulge => ({ pair, bulge, cost: pair.chord + Math.abs(bulge) * 0.6 }))
      .filter(shape => outward(shape.pair, route(shape.pair, shape.bulge, 0.5).control));
  }).sort((a, b) => a.cost - b.cost);
  const nearest = usable[0]!, fallback = shapes[0] ? route(shapes[0].pair, shapes[0].bulge, 0.5) : route(nearest, Math.min(90, nearest.chord / 3), 0.5);
  /** @param shape - Pair and bend. @returns Its routes for every caption position. */
  const stops = (shape: (typeof shapes)[number]) => captionStops.map(stop => route(shape.pair, shape.bulge, stop));
  for (const shape of shapes) {
    if (!curveClear(route(shape.pair, shape.bulge, 0.5))) continue;
    const clear = stops(shape).find(captionClear);
    if (clear) return clear;
  }
  return shapes.flatMap(stops).find(captionClear) ?? fallback;
}

/**
 * Places a boundary caption above the boundary, at the free position nearest its centre.
 * @param bounds - Boundary rectangle.
 * @param obstacles - Visible topic rectangles outside the boundary.
 * @param caption - Estimated caption box.
 * @param baseline - Baseline of the caption's first line above the boundary.
 * @returns Horizontal centre of the caption; the centre when no position along the boundary is free.
 */
export function placeBoundaryCaption(bounds: AnnotationBounds, obstacles: readonly AnnotationBounds[],
  caption: { width: number; height: number }, baseline: number): number {
  const centre = bounds.x + bounds.width / 2, reach = Math.max(0, bounds.width / 2 - caption.width / 2);
  const blocked = obstacles.map(rect => inflate(rect, clearance));
  for (let offset = 0; offset <= reach; offset += 8) {
    for (const x of offset === 0 ? [centre] : [centre - offset, centre + offset]) {
      if (!blocked.some(rect => overlaps(rect, captionBox(x, baseline, caption)))) return x;
    }
  }
  return centre;
}

/**
 * @param y - Caption anchor on the relation curve.
 * @param size - Caption box size.
 * @returns First baseline, which sits above the anchor so the last line clears the curve.
 */
export function relationBaseline(y: number, size: { width: number; height: number }): number {
  return y - 7 - ((size.height - 8) / 19 - 1) * 19;
}

/**
 * @param x - Caption centre.
 * @param baseline - First line's baseline.
 * @param size - Caption box size.
 * @returns Caption box in world coordinates.
 */
function captionBox(x: number, baseline: number, size: { width: number; height: number }): AnnotationBounds {
  return { x: x - size.width / 2, y: baseline - 17, width: size.width, height: size.height };
}

/** @param a - Start. @param c - Control. @param b - End. @param t - Curve parameter. @returns Point on the quadratic curve. */
function curvePoint(a: AnnotationPoint, c: AnnotationPoint, b: AnnotationPoint, t: number): AnnotationPoint {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** @param rect - Rectangle. @param margin - Added on each side. @returns Grown rectangle. */
function inflate(rect: AnnotationBounds, margin: number): AnnotationBounds {
  return { x: rect.x - margin, y: rect.y - margin, width: rect.width + margin * 2, height: rect.height + margin * 2 };
}

/** @param a - Rectangle. @param b - Rectangle. @returns Whether they overlap. */
function overlaps(a: AnnotationBounds, b: AnnotationBounds): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** @param rect - Rectangle. @param point - Point. @returns Whether the point lies inside. */
function contains(rect: AnnotationBounds, point: AnnotationPoint): boolean {
  return point.x > rect.x && point.x < rect.x + rect.width && point.y > rect.y && point.y < rect.y + rect.height;
}
