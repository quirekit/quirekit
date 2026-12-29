import { stroke } from "../model/objects";
import type { Board } from "../session";
import { paint } from "./paint";

/** @param ctx - Unclipped drawing surface. @param board - Workspace whose pending vertices do not enter persistence. */
export function pendingPath(ctx: CanvasRenderingContext2D, board: Board): void {
  const draft = board.pendingPath;
  if (!draft) return;
  const { item, points, hover } = draft;
  paint(ctx, [stroke(item, hover ? [...points, hover] : points)], {});
  ctx.save();
  ctx.fillStyle = "#3975ef";
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4 / board.camera.k, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
