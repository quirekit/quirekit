import { whiteboardBorderPoint, whiteboardRecord } from "@quirekit/whiteboard";
import { boxOf, center, extent, intersects, rotate } from "../geometry";
import { candidates } from "../spatial";
import type { Box, Item, Point } from "../types";

/** @param target - Bound shape. @param other - Opposite endpoint or node. @param binding - Imported attachment. @param fallback - Free vertex. @returns Projected anchor and persistent binding. */
export function anchor(target: Item | undefined, other: Item, binding: Item["startBinding"] | undefined, fallback: Point) {
  if (!target) return { point: fallback, binding: null };
  const saved = whiteboardRecord(binding) && binding.elementId === target.id ? binding : undefined;
  const link = saved ?? { elementId: target.id, focus: 0, gap: 0 };
  const fixed = saved?.fixedPoint;
  const pivot = center(target);
  // Fixed anchors may lie just outside the shape. Their offset already includes the gap.
  if (Array.isArray(fixed) && fixed.length === 2 && fixed.every(Number.isFinite)) {
    const point = rotate(
      { x: target.x + target.width * fixed[0], y: target.y + target.height * fixed[1] },
      pivot,
      Number(target.angle ?? 0)
    );
    return { point, binding: link };
  }
  const [x, y] = whiteboardBorderPoint(target, other);
  const scale = Math.max(0, Number(link.gap) || 0) / (Math.hypot(x - pivot.x, y - pivot.y) || 1);
  return { point: { x: x + (x - pivot.x) * scale, y: y + (y - pivot.y) * scale }, binding: link };
}

/** @param point - Anchor. @param node - Optional endpoint. @returns Orthogonal exit just outside the attached shape. */
function exit(point: Point, node?: Item): Point {
  if (!node) return point;
  const box = boxOf(node),
    c = center(box),
    dx = point.x - c.x,
    dy = point.y - c.y;
  return Math.abs(dx) * box.height >= Math.abs(dy) * box.width
    ? { x: c.x + Math.sign(dx) * (box.width / 2 + 16), y: point.y }
    : { x: point.x, y: c.y + Math.sign(dy) * (box.height / 2 + 16) };
}

/** @param points - Orthogonal candidates. @returns A polyline without empty or collinear legs. */
function compact(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const p of points) {
    const b = result.at(-1),
      a = result.at(-2);
    if (b && p.x === b.x && p.y === b.y) continue;
    if (a && b && ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))) result.pop();
    result.push(p);
  }
  return result.length >= 2 ? result : [points[0]!, points.at(-1)!];
}

/**
 * @param start - Start anchor.
 * @param end - End anchor.
 * @param from - Start shape.
 * @param to - End shape.
 * @param scene - Nearby obstacle candidates.
 * @returns Deterministic orthogonal path minimizing intersections, length and bends.
 */
export function route(start: Point, end: Point, from?: Item, to?: Item, scene: Iterable<Item> = []): Point[] {
  const a = exit(start, from),
    b = exit(end, to),
    bounds = extent(a, b);
  const region = { x: bounds.x - 100, y: bounds.y - 100, width: bounds.width + 200, height: bounds.height + 200 };
  const walls: Box[] = [];
  for (const item of scene) {
    if (
      item.isDeleted ||
      item.containerId ||
      item.id === from?.id ||
      item.id === to?.id ||
      !["rectangle", "ellipse", "diamond", "image", "embeddable"].includes(item.type)
    )
      continue;
    const box = boxOf(item);
    if (!intersects(box, region)) continue;
    walls.push({ x: box.x - 10, y: box.y - 10, width: box.width + 20, height: box.height + 20 });
    if (walls.length >= 32) break;
  }
  // Leave the endpoint boxes before scoring. Include them only in the middle search.
  for (const item of [from, to]) if (item) walls.push(boxOf(item));
  let best: Point[] = [],
    score = Infinity;
  /** @param via - Interior bends in scene coordinates. */
  function consider(...via: Point[]): void {
    const path = compact([a, ...via, b]);
    const candidate = compact([start, ...path, end]);
    let cost = candidate.length * 12;
    for (let i = 1; i < path.length; i++) {
      const p = path[i - 1]!,
        q = path[i]!,
        leg = extent(p, q);
      cost += leg.width + leg.height;
      for (const w of walls)
        if (leg.x < w.x + w.width && leg.x + leg.width > w.x && leg.y < w.y + w.height && leg.y + leg.height > w.y) cost += 1e7;
    }
    if (cost < score) {
      score = cost;
      best = candidate;
    }
  }
  const middle = center(bounds);
  consider({ x: middle.x, y: a.y }, { x: middle.x, y: b.y });
  consider({ x: a.x, y: middle.y }, { x: b.x, y: middle.y });
  consider({ x: a.x, y: b.y });
  consider({ x: b.x, y: a.y });
  for (const wall of walls) {
    for (const x of [wall.x, wall.x + wall.width]) consider({ x, y: a.y }, { x, y: b.y });
    for (const y of [wall.y, wall.y + wall.height]) consider({ x: a.x, y }, { x: b.x, y });
  }
  return best;
}

/** @param line - Routed element. @returns Whether its bends are deliberately pinned. */
export function pinned(line: Item): boolean {
  return !!(
    (whiteboardRecord(line.customData) && line.customData.quirekitManualRoute) ||
    (Array.isArray(line.fixedSegments) && line.fixedSegments.length)
  );
}

/** @param points - Existing route. @param start - New first anchor. @param end - New last anchor.
 * @returns Original interior legs joined orthogonally to both new anchors. */
export function reanchor(points: Point[], start: Point, end: Point): Point[] {
  const second = points[1]!,
    penultimate = points.at(-2)!;
  const leading = points[0]!.x === second.x ? { x: start.x, y: second.y } : { x: second.x, y: start.y };
  const trailing = points.at(-1)!.x === penultimate.x ? { x: end.x, y: penultimate.y } : { x: penultimate.x, y: end.y };
  return compact([start, leading, ...points.slice(1, -1), trailing, end]);
}

/** @param before - Previous stack. @param after - Working stack. @param changed - Mutated ids.
 * @returns Query over both vacated and newly occupied areas. */
export function obstacleChanges(before: readonly Item[], after: Map<string, Item>, changed: Set<string>) {
  const moved: Item[] = [];
  const pending = new Set(changed);
  for (const item of before) {
    if (!pending.delete(item.id)) continue;
    const next = after.get(item.id);
    if (
      next &&
      item.x === next.x &&
      item.y === next.y &&
      item.width === next.width &&
      item.height === next.height &&
      item.angle === next.angle &&
      item.isDeleted === next.isDeleted
    )
      continue;
    if (!item.isDeleted) moved.push(item);
    if (next && !next.isDeleted) moved.push(next);
  }
  for (const id of pending) if (after.has(id)) moved.push(after.get(id)!);
  const walls = moved.filter(
    (item) => !item.containerId && ["rectangle", "ellipse", "diamond", "image", "embeddable"].includes(item.type)
  );
  return (line: Item) => {
    if (!walls.length || !line.elbowed || line.angle || pinned(line) || changed.has(line.id)) return false;
    const box = boxOf(line);
    const region = { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 };
    return candidates(walls, region, boxOf).some((item) => intersects(boxOf(item), region));
  };
}
