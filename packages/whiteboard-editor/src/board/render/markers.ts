import type { Point } from "../model/types";

/** @param points - Original vertices. @param kind - Exchange marker. @param tail - Start or end. @param width - Line width. @returns Shared marker geometry with the tip at its origin. */
export function marker(points: readonly Point[], kind: unknown, tail: boolean, width: number) {
  if (!kind || typeof kind !== "string" || points.length < 2) return;
  const tip = (tail ? points[0] : points.at(-1))!;
  let i = tail ? 1 : points.length - 2;
  while (points[i]?.x === tip.x && points[i]?.y === tip.y) i += tail ? 1 : -1;
  const from = points[i];
  if (!from) return;
  // Marker families need different proportions. Cap their length on short segments.
  const segment = Math.hypot(tip.x - from.x, tip.y - from.y);
  const size = Math.min(9 + width * 2, segment * 0.45);
  const h = size * 0.55;
  let d = "",
    fill = false;
  if (kind === "circle" || kind === "dot" || kind === "circle_outline") {
    const r = kind === "dot" ? size * 0.31 : h;
    d = `M${r} 0A${r} ${r} 0 1 0 ${-r} 0A${r} ${r} 0 1 0 ${r} 0Z`;
    fill = true;
  } else if (kind.startsWith("diamond") || kind.startsWith("triangle")) {
    const diamond = kind.startsWith("diamond"),
      length = size * (diamond ? 0.73 : 0.93),
      half = size * (diamond ? 0.35 : 0.42);
    d = `M0 0L${-length} ${-half}` + (diamond ? `L${-2 * length} 0` : "") + `L${-length} ${half}Z`;
    fill = true;
  } else if (kind === "bar" || kind.startsWith("crowfoot_")) {
    const x = kind === "bar" ? 0 : -size * 1.25;
    const half = kind === "bar" ? size : h;
    if (kind.startsWith("crowfoot_zero_or_")) {
      const r = size * .35, cx = x - 2*r;
      d = "M" + (cx+r) + " 0a" + r+" "+r+" 0 1 0 "+(-2*r)+" 0a"+r+" "+r+" 0 1 0 "+(2*r)+" 0Z";
      if (kind.endsWith("_one")) d += "M"+(-size*.55)+" "+(-half)+"v"+(2*half);
    } else if (kind !== "crowfoot_many") d = `M${x} ${-half}V${half}`;
    if (kind.endsWith("_many")) d += `M0 ${-h}L${-size * 1.25} 0L0 ${h}`;
  } else d = `M${-size * 1.6} ${-h}L0 0L${-size * 1.6} ${h}`;
  return { tip, angle: Math.atan2(tip.y - from.y, tip.x - from.x), d, fill, hollow: kind.endsWith("_outline") };
}

/** @param ctx - Local connector context. @param points - Original vertices. @param kind - Exchange marker. @param tail - Use first vertex. @param background - Surface for hollow marks. */
export function drawMarker(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  kind: unknown,
  tail: boolean,
  background = "#fff"
): void {
  const mark = marker(points, kind, tail, ctx.lineWidth);
  if (!mark) return;
  const path = new Path2D(mark.d);
  ctx.save();
  ctx.translate(mark.tip.x, mark.tip.y);
  ctx.rotate(mark.angle);
  ctx.setLineDash([]);
  ctx.fillStyle = mark.hollow ? background : ctx.strokeStyle;
  if (mark.fill) ctx.fill(path);
  ctx.stroke(path);
  ctx.restore();
}
