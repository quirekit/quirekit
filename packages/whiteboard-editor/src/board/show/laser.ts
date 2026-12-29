import type { TracePoint } from "../input/types";
import { addLaserSamples } from "../input/laser/samples";
import { laserDuration, paintLaser } from "../input/laser/paint";
import type { Board } from "../session";

/** @param board - Owner window. @param surface - Transparent slide layer.
 * @param move - Swipe navigation. @returns Trail reset for page changes, resize and exit.
 */
export function pointer(board: Board, surface: HTMLCanvasElement, move: (step: number) => void) {
  const samples: TracePoint[] = [];
  let stroke = 0,
    frame = 0,
    down: PointerEvent | undefined;
  const ctx = surface.getContext("2d")!;
  /** @param now - Current presentation time. */
  function draw(now: number): void {
    while (samples.length && now - samples[0]!.time > laserDuration) samples.shift();
    ctx.clearRect(0, 0, surface.width, surface.height);
    if (samples.length) paintLaser(ctx, samples, now);
    frame = samples.length ? board.win.requestAnimationFrame(draw) : 0;
  }
  /** @param event - Pointer sample in client CSS pixels. */
  function point(event: PointerEvent): void {
    if (event.pointerId !== down?.pointerId || event.pointerType === "touch") return;
    const box = surface.getBoundingClientRect();
    addLaserSamples(samples, stroke, { x: event.clientX - box.x, y: event.clientY - box.y }, performance.now(), surface, event);
    if (!frame) frame = board.win.requestAnimationFrame(draw);
  }
  surface.onpointerdown = (event) => {
    if (down || event.button !== 0) return;
    down = event;
    surface.setPointerCapture(event.pointerId);
    stroke++;
    point(event);
  };
  surface.onpointermove = point;
  surface.onpointerup = (event) => {
    if (event.pointerId !== down?.pointerId) return;
    const dx = event.clientX - down.clientX,
      dy = event.clientY - down.clientY;
    down = undefined;
    if (event.pointerType === "touch" && Math.abs(dx) > Math.max(38, Math.abs(dy) * 1.5)) move(dx < 0 ? 1 : -1);
  };
  surface.onlostpointercapture = (event) => {
    if (event.pointerId === down?.pointerId) down = undefined;
  };
  return () => {
    board.win.cancelAnimationFrame(frame);
    frame = 0;
    samples.length = 0;
    down = undefined;
    ctx.clearRect(0, 0, surface.width, surface.height);
  };
}
