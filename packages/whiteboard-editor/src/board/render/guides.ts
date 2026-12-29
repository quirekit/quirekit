import type { Board } from "../session";
import type { Point } from "../model/types";

/** @param ctx - Scene or selection-local coordinates. @param points - Vertices used for picking. @param k - Camera zoom. */
export function drawLoop(ctx: CanvasRenderingContext2D, points: Point[], k: number): void {
  ctx.save();
  ctx.lineWidth = 1.5 / k;
  ctx.setLineDash([5 / k, 3 / k]);
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.strokeStyle = "#3975ef";
  ctx.fillStyle = "#4279ee12";
  ctx.fill("evenodd");
  ctx.stroke();
  ctx.restore();
}

/** @param ctx - Current viewport in scene coordinates. @param board - Ephemeral selection trace and guides, excluded from export. */
export function guides(ctx: CanvasRenderingContext2D, board: Board): void {
  if (!board.guides.length && !board.lasso) return;
  ctx.save();
  const k = board.camera.k;
  ctx.lineWidth = 1.5 / k;
  ctx.setLineDash([5 / k, 3 / k]);
  ctx.strokeStyle = "#e65096";
  for (const [a, b] of board.guides) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
  if (board.lasso) drawLoop(ctx, board.lasso, k);
}
