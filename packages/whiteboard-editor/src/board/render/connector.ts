import { isQuadratic } from "../model/curves";
import { knots, vertices } from "../model/connector";
import type { Item } from "../model/types";

/** @param ctx - Scene-space canvas. @param item - Line with active editing handles. @param k - Camera scale for fixed screen sizes. */
export function connectorHandles(ctx: CanvasRenderingContext2D, item: Item, k: number): void {
  const points = knots(item);
  ctx.save();
  ctx.strokeStyle = "#3975ef";
  if (points.length > 2 && item.roundness && !isQuadratic(item)) {
    ctx.lineWidth = 1 / k;
    ctx.setLineDash([3 / k, 4 / k]);
    ctx.beginPath();
    vertices(item).forEach((point, i) => (i ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.lineWidth = 1.5 / k;
  points.forEach(({ x, y }, i) => {
    const end = !i || i === points.length - 1;
    ctx.fillStyle = end ? "white" : "#c5d7ff";
    ctx.beginPath();
    ctx.arc(x, y, (end ? 5 : 4) / k, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}
