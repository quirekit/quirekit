import { connect, stroke } from "../../model/objects";
import { connector, knotAt, manualPath, vertices } from "../../model/connector";
import { pick } from "../../model/geometry";
import { updateScene } from "../../model/scene";
import type { Board } from "../../session";
import type { Item, Point } from "../../model/types";

/** @param board - Workspace. @param first - Current path preset. @param point - New scene vertex. */
export function extendPath(board: Board, first: Item, point: Point): void {
  board.pendingPath ??= { item: manualPath(first), points: [] };
  const pending = board.pendingPath;
  const last = pending.points.at(-1);
  if (last && Math.hypot(last.x - point.x, last.y - point.y) * board.camera.k < 4) {
    if (pending.points.length >= 2) finishPath(board);
    return;
  }
  pending.points.push(point);
  pending.hover = point;
  board.draw();
}

/** @param board - Commit all clicks as one undoable open path. */
export function finishPath(board: Board): void {
  const pending = board.pendingPath;
  board.pendingPath = undefined;
  if (!pending || pending.points.length < 2) {
    board.draw();
    return;
  }
  const { item, points } = pending;
  const scene = board.scene;
  /** @param p - Endpoint. @returns Supported attached shape. */
  function target(p: Point): Item | undefined {
    const result = pick(scene.elements, p, 8 / board.camera.k);
    return result && ["rectangle", "diamond", "ellipse"].includes(result.type) ? result : undefined;
  }
  const a = target(points[0]!),
    b = target(points.at(-1)!);
  const path = stroke(item, points);
  const result = item.type === "arrow" ? connect(path, a, a === b ? undefined : b, scene.elements) : path;
  board.commit(updateScene(scene, [result]), [result.id], board.tool);
  board.choose("selection");
}

/** @param board - Workspace. @param at - Pointer location. @returns Whether an interior point was added or removed. */
export function editKnot(board: Board, at: Point): boolean {
  const item = connector(board.selection);
  if (!item || item.locked || item.elbowed) return false;
  const points = vertices(item);
  const index = knotAt(item, at, 10 / board.camera.k);
  if (index !== undefined && points.length > 2 && index > 0 && index < points.length - 1) points.splice(index, 1);
  else {
    let best = 12 / board.camera.k,
      insert = -1;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1]!,
        q = points[i]!,
        dx = q.x - p.x,
        dy = q.y - p.y;
      const u = Math.max(0, Math.min(1, ((at.x - p.x) * dx + (at.y - p.y) * dy) / (dx * dx + dy * dy || 1)));
      const distance = Math.hypot(at.x - p.x - u * dx, at.y - p.y - u * dy);
      if (distance < best) {
        best = distance;
        insert = i;
      }
    }
    if (insert < 0) return false;
    points.splice(insert, 0, at);
  }
  const next = stroke(manualPath(item), points);
  if (points.length === 2) next.roundness = null;
  board.commit(updateScene(board.scene, [next]));
  return true;
}
