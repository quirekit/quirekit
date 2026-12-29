import type { Point } from "../model/types";
import type { Board } from "../session";
import { laserNeighbors } from "./laser/curve";
import { paintLaser, laserColor, laserDuration, laserRadius } from "./laser/paint";
import { addLaserSamples } from "./laser/samples";
import type { TracePoint } from "./types";

/** @param board - Live session. @returns An ephemeral overlay in local CSS pixels, independent of camera and scene paints. */
export function pointerTrail(board: Board) {
  const layer = board.owner.createElement("canvas");
  layer.className = "qk-board-trail";
  layer.setAttribute("aria-hidden", "true");
  layer.hidden = true;
  board.root.append(layer);
  const ctx = layer.getContext("2d")!;
  const samples: TracePoint[] = [];
  const eraserDuration = 270;
  let tip: Point | undefined,
    frame = 0,
    stroke = 0;
  /** Clear transient marks without scheduling any document paint. */
  function clear(): void {
    board.win.cancelAnimationFrame(frame);
    frame = 0;
    tip = undefined;
    samples.length = 0;
    layer.hidden = true;
    layer.width = layer.height = 0;
  }
  board.lifetime.signal.addEventListener("abort", clear, { once: true });
  /** @param point - Local position. @param radius - Screen radius. @param color - Disk color. */
  function dot(point: Point, radius: number, color: string): void {
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  /** @param now - Frame time on the same clock as the pointer samples. */
  function paintEraser(now: number): void {
    ctx.lineCap = "round";
    ctx.strokeStyle = board.dark ? "#d0d9eb" : "#8291a9";
    for (const [i, p] of samples.entries()) {
      const from = samples[i - 1],
        life = Math.max(0, 1 - (now - p.time) / eraserDuration);
      ctx.globalAlpha = life * 0.4;
      ctx.lineWidth = board.pen.eraserSize * life;
      if (!from || from.stroke !== p.stroke) {
        dot(p, ctx.lineWidth / 2, String(ctx.strokeStyle));
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  /** Draw only the short-lived overlay. The cursor can remain stationary without a running timer. */
  function draw(): void {
    frame = 0;
    const laser = board.tool === "laser",
      duration = laser ? laserDuration : eraserDuration,
      now = board.win.performance.now();
    // The left edge of the filter must stay stable while older input expires.
    const first = samples.findIndex(p => now - p.time < duration);
    if (first < 0) samples.length = 0;
    else if (first > 0) {
      let keep = first;
      if (laser) while (keep > 0 && first - keep < laserNeighbors && samples[keep - 1]!.stroke === samples[first]!.stroke) keep--;
      if (keep) samples.splice(0, keep);
    }
    if (!tip && !samples.length) {
      clear();
      return;
    }
    const ratio = Math.min(3, board.win.devicePixelRatio || 1),
      width = Math.round(board.canvas.clientWidth * ratio),
      height = Math.round(board.canvas.clientHeight * ratio);
    if (layer.width !== width || layer.height !== height) {
      layer.width = width;
      layer.height = height;
    }
    layer.hidden = false;
    ctx.resetTransform();
    ctx.clearRect(0, 0, width, height);
    ctx.scale(ratio, ratio);
    if (laser) paintLaser(ctx, samples, now);
    else paintEraser(now);
    if (tip) {
      if (laser) {
        const drawing = board.root.dataset.drag === "laser";
        if (!drawing) dot(tip, 9, "#ff27462b");
        dot(tip, drawing ? laserRadius : 4, laserColor);
      } else {
        const radius = board.pen.eraserSize / 2;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, radius, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#fff";
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "#273650";
        ctx.stroke();
      }
    }
    if (samples.length) frame = board.win.requestAnimationFrame(draw);
  }
  /** @param point - Visible tip, or undefined on exit. @param down - Leave a fading stroke. @param start - Avoid joining separate gestures. @param event - Raw motion for optional coalesced samples. */
  function move(point: Point | undefined, down = false, start = false, event?: PointerEvent): void {
    if (start) stroke++;
    tip = point;
    if (point && down && (board.tool === "laser" || !board.pen.partial)) {
      const now = board.win.performance.now();
      if (board.tool === "laser") addLaserSamples(samples, stroke, point, now, board.canvas, event);
      else {
        samples.push({ ...point, stroke, time: now });
        if (samples.length > 180) samples.shift();
      }
    }
    if (!frame) frame = board.win.requestAnimationFrame(draw);
  }
  return { move, clear };
}
