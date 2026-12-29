import type { Point } from "../../model/types";
import type { LaserKnot, TracePoint } from "../types";
import { distance, laserCurve } from "./curve";

export const laserDuration = 900;
export const laserColor = "#fa1935";
export const laserRadius = 2.1;

/** @param age - Time since this part of the stroke was drawn. @returns Local half width in CSS pixels. */
function radius(age: number): number {
  const remaining = Math.min(1, Math.max(0, (laserDuration - age) / 490));
  return laserRadius * remaining * (2 - remaining);
}

/**
 * @param ctx - Open path on the presentation layer.
 * @param points - A continuous run with no sharp reversals.
 * @param now - Frame time on the input clock.
 */
function outline(ctx: CanvasRenderingContext2D, points: readonly LaserKnot[], now: number): void {
  const first = points[0]!, last = points[points.length - 1]!;
  const startAngle = Math.atan2(first.outgoing.y, first.outgoing.x) - Math.PI / 2;
  const left: Point[] = [], right: Point[] = [];
  // Both edges use the same centerline tangents and the width at each sample's
  // own time. A fresh stroke stays full width even across a very short pause.
  for (let i = 0; i < points.length; i++) {
    const p = points[i]!;
    const d = i ? p.incoming : p.outgoing;
    const scale = radius(now - p.time) / (Math.hypot(d.x, d.y) || 1);
    left.push({ x: p.x - d.y * scale, y: p.y + d.x * scale });
    right.push({ x: p.x + d.y * scale, y: p.y - d.x * scale });
  }

  /** @param edge - Offset edge. @param from - First knot. @param step - Order along the closed path. */
  function side(edge: Point[], from: number, step: number): void {
    for (let i = from; edge[i + step]; i += step) {
      const j = i + step, a = edge[i]!, b = edge[j]!;
      const da = step > 0 ? points[i]!.outgoing : points[i]!.incoming;
      const db = step > 0 ? points[j]!.incoming : points[j]!.outgoing;
      const span = points[Math.min(i, j)]!.trimmedSpan ?? distance(a, b);
      const handle = step * span / 3;
      ctx.bezierCurveTo(a.x + da.x * handle, a.y + da.y * handle,
        b.x - db.x * handle, b.y - db.y * handle, b.x, b.y);
    }
  }
  ctx.moveTo(left[0]!.x, left[0]!.y);
  side(left, 0, 1);
  const endAngle = Math.atan2(last.incoming.y, last.incoming.x) + Math.PI / 2;
  ctx.arc(last.x, last.y, radius(now - last.time), endAngle, endAngle - Math.PI, true);
  side(right, right.length - 1, -1);
  ctx.arc(first.x, first.y, radius(now - first.time), startAngle, startAngle - Math.PI, true);
  ctx.closePath();
}

/** @param ctx - Local overlay. @param samples - One press. @param now - Frame time. */
function paintStroke(ctx: CanvasRenderingContext2D, samples: readonly TracePoint[], now: number): void {
  const curve = laserCurve(samples, now - laserDuration);
  if (!curve.length) return;
  ctx.beginPath();
  if (curve.length === 1) {
    const p = curve[0]!;
    ctx.arc(p.x, p.y, radius(now - p.time), 0, Math.PI * 2);
  } else {
    // At a cusp the normal flips sides. Round both ends inside the same fill
    // so backtracking cannot twist the outline into an hourglass or cut a hole.
    let start = 0;
    for (let i = 1; i < curve.length - 1; i++) {
      if (!curve[i]!.cusp) continue;
      outline(ctx, curve.slice(start, i + 1), now);
      start = i;
    }
    outline(ctx, curve.slice(start), now);
  }
  ctx.fill();
}

/** @param ctx - Transparent overlay. @param samples - Bounded recent samples. @param now - Frame time. */
export function paintLaser(ctx: CanvasRenderingContext2D, samples: readonly TracePoint[], now: number): void {
  ctx.fillStyle = laserColor;
  let start = 0;
  for (let i = 1; i <= samples.length; i++) {
    if (samples[i]?.stroke === samples[start]!.stroke) continue;
    paintStroke(ctx, samples.slice(start, i), now);
    start = i;
  }
}
