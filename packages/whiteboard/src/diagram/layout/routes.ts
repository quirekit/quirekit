import type { DiagramElement } from "../types";
import { border } from "../edges";
import type { Link, Point, Route } from "./types";

/**
 * @param links - Directed connections inside the layout.
 * @param items - Final node positions.
 * @param labels - Bound text by parent.
 * @param ranks - Layer number by ID.
 * @param right - Use horizontal flow.
 * @param outside - Free edge beyond the last row or column of nodes.
 * @returns Scene-space paths. Long and returning edges travel in separate outer lanes.
 */
export function routeLinks(
  links: readonly Link[],
  items: Map<string, DiagramElement>,
  labels: Map<string, DiagramElement>,
  ranks: Map<string, number>,
  right: boolean,
  outside: number
): Map<string, Route> {
  const routes = new Map<string, Route>();
  const outer = new Map<number, string>();
  for (const [id, layer] of ranks) outer.set(layer, id);
  /** @param main - Flow position. @param cross - Perpendicular position. @returns Absolute scene point. */
  function point(main: number, cross: number): Point {
    return right ? [main, cross] : [cross, main];
  }
  for (const { id, from, to } of links) {
    const a = items.get(from)!,
      b = items.get(to)!,
      label = labels.get(id);
    const gap = ((right ? label?.height : label?.width) ?? 0) / 2 + 7;
    if (ranks.get(to) === ranks.get(from)! + 1) {
      const start = border(a, b),
        end = border(b, a);
      routes.set(id, {
        points: [start, end],
        label: [(start[0] + end[0]) / 2 + (right ? 0 : gap), (start[1] + end[1]) / 2 - (right ? gap : 0)]
      });
      continue;
    }
    const axis = right ? "x" : "y",
      cross = right ? "y" : "x";
    const length = right ? "width" : "height",
      size = right ? "height" : "width";
    const start = a[axis] + a[length],
      end = b[axis];
    const p = a[cross] + a[size] / 2,
      q = b[cross] + b[size] / 2;
    // Outermost nodes can use their free side. This separates a return
    // connection from the outgoing branch instead of sharing its first leg.
    const lane = outside + 36;
    const fromSide = outer.get(ranks.get(from)!) === from;
    const toSide = outer.get(ranks.get(to)!) === to;
    const u = fromSide ? start - a[length] / 2 : start + 28,
      v = toSide ? end + b[length] / 2 : end - 28;
    routes.set(id, {
      points: [
        ...(fromSide ? [point(u, p + a[size] / 2)] : [point(start, p), point(u, p)]),
        point(u, lane),
        point(v, lane),
        ...(toSide ? [point(v, q + b[size] / 2)] : [point(v, q), point(end, q)])
      ],
      label: point((u + v) / 2, lane + gap)
    });
    outside = lane + gap * 2;
  }
  return routes;
}
