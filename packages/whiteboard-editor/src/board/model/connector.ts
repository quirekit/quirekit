import { whiteboardBindingId, whiteboardRecord } from "@quirekit/whiteboard";
import { midpoint, quadraticPoint } from "@quirekit/drawing-geometry/bezier";
import { isQuadratic } from "./curves";
import { center, path, rawBounds, rotate } from "./geometry";
import { connect, stroke } from "./objects";
import type { Item, Point } from "./types";

/** @param items - Visible selection. @returns One editable line, including an imported routed elbow. */
export function connector(items: readonly Item[]): Item | undefined {
  const root = items.find(e => !e.containerId);
  if (!root || items.some(e => e !== root && e.containerId !== root.id)) return;
  if ((root.type === "arrow" || root.type === "line") && Array.isArray(root.points) && root.points.length >= 2)
    return root;
}

/** @param item - Line, possibly rotated. @returns Actual world vertices for editing. */
export function vertices(item: Item): Point[] {
  const points = path(item);
  if (!item.angle) return points;
  const pivot = center(rawBounds(item));
  return points.map(p => rotate(p, pivot, Number(item.angle)));
}

/** @param item - Single line. @returns Point handles with a virtual bend in a straight segment. */
export function knots(item: Item): Point[] {
  const points = vertices(item);
  if (points.length === 2) return [points[0]!, midpoint(points[0]!, points[1]!), points[1]!];
  if (isQuadratic(item)) points[1] = quadraticPoint(points[0]!, points[1]!, points[2]!, 0.5);
  return points;
}

/** @param line - Original path. @returns Existing foreign metadata without automatic template regeneration. */
export function manualPath(line: Item): Item {
  const data = whiteboardRecord(line.customData) ? { ...line.customData } : {};
  delete data.quirekitArrowStyle;
  delete data.quirekitCurve;
  delete data.quirekitManualRoute;
  const result:Item = { ...line, angle: 0, customData: data };
  delete result.fixedSegments;
  return result;
}

/** @param item - Line. @param point - Scene cursor. @param radius - Scene handle radius. @returns Best target, endpoints win ties. */
export function knotAt(item: Item, point: Point, radius: number): number | undefined {
  const points = knots(item);
  let best: number | undefined;
  for (const i of [0, points.length - 1, ...points.slice(1, -1).map((_, index) => index + 1)]) {
    const p = points[i]!;
    const distance = Math.hypot(p.x - point.x, p.y - point.y);
    if (distance < radius) {
      best = i;
      radius = distance;
    }
  }
  return best;
}

/** @param line - Committed line. @param index - Visible knot. @param delta - Travel from press. @param items - Binding candidates. @param target - Hit tester for the dragged end. @returns A new native line. */
export function bendLine(line: Item, index: number, delta: Point, items: readonly Item[], target: (p: Point) => Item | undefined): Item {
  const points = vertices(line),
    handles = knots(line);
  const p = { x: handles[index]!.x + delta.x, y: handles[index]!.y + delta.y };
  if (index === 0 || index === handles.length - 1) {
    points[index === 0 ? 0 : points.length - 1] = p;
    const moved = stroke({ ...line, angle: 0 }, points);
    const start = index === 0 ? target(p) : items.find(e => e.id === whiteboardBindingId(line.startBinding));
    const end = index !== 0 ? target(p) : items.find(e => e.id === whiteboardBindingId(line.endBinding));
    return connect(moved, start, start === end ? undefined : end, items);
  }
  const next = manualPath(line);
  if (line.elbowed) {
    const fixed={...next, customData:{...(whiteboardRecord(next.customData)?next.customData:{}),quirekitManualRoute:true}};
    if(points.length===2){
      const [a,b]=[points[0]!,points[1]!];
      const horizontal=Math.abs(a.x-b.x)>=Math.abs(a.y-b.y);
      return stroke(fixed,horizontal?[a,{x:a.x,y:p.y},p,{x:b.x,y:p.y},b]:[a,{x:p.x,y:a.y},p,{x:p.x,y:b.y},b]);
    }
    const prev=points[index-1]!,after=points[index+1]!;
    const via = prev.x===points[index]!.x ? {x:prev.x,y:p.y} : {x:p.x,y:prev.y};
    const out = after.x===points[index]!.x ? {x:after.x,y:p.y} : {x:p.x,y:after.y};
    points.splice(index,1,via,p,out);
    return stroke(fixed,points.filter((p,i)=>!i || p.x!==points[i-1]!.x || p.y!==points[i-1]!.y));
  }
  if (points.length === 2 || isQuadratic(line)) {
    // The user grips the on-curve midpoint. Solve B(1/2) for the quadratic control point.
    const first = points[0]!,
      last = points.at(-1)!,
      mid = midpoint(first, last);
    return stroke(
      {
        ...next,
        customData: { ...(whiteboardRecord(next.customData) ? next.customData : {}), quirekitCurve: "quadratic" },
        roundness: { type: 2 }
      },
      [first, { x: 2 * p.x - mid.x, y: 2 * p.y - mid.y }, last]
    );
  }
  points[index] = p;
  return stroke(next, points);
}
