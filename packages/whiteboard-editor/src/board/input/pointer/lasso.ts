import { FillRule, intersectD } from "clipper2-ts";
import { isQuadratic, pathIntersects } from "../../model/curves";
import { area, boxOf, center, extentOf, intersects, path, rotate } from "../../model/geometry";
import { inkBounds, visibleInk } from "../../model/ink/coverage";
import { containsInk } from "../../model/mask";
import { candidates } from "../../model/spatial";
import type { Box, Item, Point } from "../../model/types";
import type { Board } from "../../session";
import type { Drag, SelectionLoop } from "../types";

/**
 * @param polygon - Closed trace in scene units.
 * @param a - Beginning of a flattened stroke segment.
 * @param b - End of the same segment.
 * @returns Whether a segment passes through the loop even when both samples are outside it.
 */
function crosses(polygon: Point[], a: Point, b: Point): boolean {
  const dx = b.x - a.x, dy = b.y - a.y;
  let p = polygon.at(-1)!;
  for (const q of polygon) {
    const x = q.x - p.x, y = q.y - p.y;
    const det = dx * y - dy * x;
    if (det) {
      const t = ((p.x - a.x) * y - (p.y - a.y) * x) / det;
      const u = ((p.x - a.x) * dy - (p.y - a.y) * dx) / det;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
    }
    p = q;
  }
  return false;
}

/**
 * @param item - Root object in the original scene.
 * @param polygon - Scene-space lasso vertices.
 * @param bounds - Extent shared by all candidates on release.
 * @returns Whether the visible path or shape center is selected.
 */
export function lassoHit(item: Item, polygon: Point[], bounds = extentOf([polygon])): boolean {
  if (item.isDeleted || item.containerId || item.locked || polygon.length < 3) return false;
  const box = inkBounds(item, boxOf(item));
  if (!intersects(box, bounds)) return false;
  const pivot = center(box);
  // Selecting a frame expands all its children. A loop inside it should only pick the enclosed objects.
  if (item.type === "frame" || item.type === "magicframe")
    return [box.x, box.x + box.width].every(x =>
      [box.y, box.y + box.height].every(y => containsInk([polygon], { x, y }))
    );
  if (!Array.isArray(item.points)) return containsInk([polygon], pivot);
  const angle = Number(item.angle ?? 0);
  const fill = visibleInk(item);
  if (fill) {
    const rings = fill.map(ring => ring.map(p => rotate(p, pivot, angle)));
    return intersectD(rings, [polygon], FillRule.EvenOdd, 3).length > 0;
  }
  // Project before testing, using the same rounded segments as the painter and box selection.
  const points = path(item).map(p => angle ? rotate(p, pivot, angle) : p);
  if (points.length && containsInk([polygon], points[0]!)) return true;
  return pathIntersects(points, item.type === "freedraw" || !!item.roundness, isQuadratic(item), bounds, 1 / 8,
    (a, b) => crosses(polygon, a, b));
}

/** @param loop - Retained outline. @param p - Scene position. @returns Whether the whole selection owns this press. */
export function inLoop(loop: SelectionLoop | undefined, p: Point): boolean {
  if (!loop) return false;
  const x = p.x - loop.anchor.x, y = p.y - loop.anchor.y;
  const box = loop.bounds;
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height &&
    containsInk([loop.points], { x, y });
}

/** @param board - Active workspace. @param drag - Completed freehand trace, never written to the scene. */
export function finishLasso(board: Board, drag: Drag): void {
  const polygon = drag.points;
  const bounds = extentOf([polygon]);
  const ids = drag.additive ? [...board.selected] : [];
  // A tap or straight swipe cannot define a movable region.
  const start = polygon[0]!, second = polygon[1];
  if (second && polygon.some(p => (p.x - start.x) * (second.y - start.y) !== (p.y - start.y) * (second.x - start.x))) {
    for (const item of candidates(board.scene.elements, bounds, boxOf))
      if (lassoHit(item, polygon, bounds)) ids.push(item.id);
  }
  const extending = drag.additive && board.selected.size > 0;
  board.select(ids);
  if (!board.selected.size) return;
  // Disjoint additive selections need handles around the complete set.
  if (extending || board.selection.some(item => item.locked)) return board.choose("selection");
  const anchor = area(board.selection);
  board.loop = {
    anchor,
    points: polygon.map(p => ({ x: p.x - anchor.x, y: p.y - anchor.y })),
    bounds: { ...bounds, x: bounds.x - anchor.x, y: bounds.y - anchor.y }
  };
}
