import { area, boxOf } from "../../model/geometry";
import type { Point, Box } from "../../model/types";
import type { Board } from "../../session";
import type { Drag } from "../types";

/** @param k - Camera scale. @returns Visible grid spacing in scene coordinates. */
export function gridStep(k: number): number {
  return 22 * 2 ** Math.ceil(Math.log2(14 / (22 * k)));
}

/** @param board - Workspace. @param point - Free scene coordinate. @returns A grid intersection or original point. */
export function grid(board: Board, point: Point): Point {
  if (board.snap !== "grid") return point;
  const step = gridStep(board.camera.k);
  return { x: Math.round(point.x / step) * step, y: Math.round(point.y / step) * step };
}

/** @param board - Workspace. @param bounds - Desired world bounds. @returns Translation to the winning targets. */
function snap(board: Board, bounds: Box): Point {
  const result = { x: 0, y: 0 };
  const guides: Partial<Record<"x" | "y", [Point, Point]>> = {};
  const distance = { x: 6 / board.camera.k, y: 6 / board.camera.k };
  for (const item of board.scene.elements) {
    if (item.isDeleted || item.containerId || board.selected.has(item.id) || Array.isArray(item.points)) continue;
    const box = boxOf(item);
    for (const axis of ["x", "y"] as const) {
      const other = axis === "x" ? "y" : "x",
        size = axis === "x" ? "width" : "height",
        span = axis === "x" ? "height" : "width";
      for (const target of [box[axis], box[axis] + box[size] / 2, box[axis] + box[size]]) {
        for (const edge of [bounds[axis], bounds[axis] + bounds[size] / 2, bounds[axis] + bounds[size]]) {
          const delta = target - edge;
          if (Math.abs(delta) >= distance[axis]) continue;
          distance[axis] = Math.abs(delta);
          result[axis] = delta;
          const min = Math.min(bounds[other], box[other]),
            max = Math.max(bounds[other] + bounds[span], box[other] + box[span]);
          guides[axis] =
            axis === "x"
              ? [
                  { x: target, y: min },
                  { x: target, y: max }
                ]
              : [
                  { x: min, y: target },
                  { x: max, y: target }
                ];
        }
      }
    }
  }
  board.guides = Object.values(guides);
  return result;
}

/** @param board - Current grid and guides. @param drag - Gesture. @param p - Raw scene point. @returns Constrained drawing end. */
export function endPoint(board: Board, drag: Drag, p: Point): Point {
  if (!drag.moved || drag.item?.type === "freedraw") return p;
  const start = drag.start;
  let q = grid(board, p);
  if (board.snap === "objects") {
    const offset = snap(board, { ...q, width: 0, height: 0 });
    q = { x: q.x + offset.x, y: q.y + offset.y };
  }
  if (!drag.constrain) return q;
  const dx = q.x - start.x,
    dy = q.y - start.y;
  if (drag.item?.type === "arrow" || drag.item?.type === "line") {
    const step = Math.PI / 12,
      angle = Math.round(Math.atan2(dy, dx) / step) * step;
    const distance = Math.hypot(dx, dy);
    return { x: start.x + distance * Math.cos(angle), y: start.y + distance * Math.sin(angle) };
  }
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return { x: start.x + (dx < 0 ? -side : side), y: start.y + (dy < 0 ? -side : side) };
}

/** @param board - Active preferences. @param drag - Gesture. @param delta - Raw scene movement. @returns Aligned displacement. */
export function movement(board: Board, drag: Drag, delta: Point): Point {
  const box = area(board.selection),
    moved = { ...box, x: box.x + delta.x, y: box.y + delta.y };
  const offset = board.snap === "objects" ? snap(board, moved) : { x: 0, y: 0 };
  const point = grid(board, moved);
  const x = point.x + offset.x - box.x,
    y = point.y + offset.y - box.y;
  return !drag.constrain ? { x, y } : Math.abs(delta.x) > Math.abs(delta.y) ? { x, y: 0 } : { x: 0, y };
}
