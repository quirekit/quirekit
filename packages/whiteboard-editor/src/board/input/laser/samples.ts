import type { Point } from "../../model/types";
import type { TracePoint } from "../types";

const maxSamples = 384;

/**
 * @param samples - Session-local trail, in chronological order.
 * @param stroke - Current press identity.
 * @param point - Exact endpoint in local CSS pixels.
 * @param now - Current monotonic time.
 * @param canvas - Displayed input surface.
 * @param event - Optional move containing higher-frequency tablet or mouse samples.
 */
export function addLaserSamples(samples: TracePoint[], stroke: number, point: Point, now: number,
  canvas: HTMLCanvasElement, event?: PointerEvent): void {
  /** @param p - Projected point. @param time - Monotonic time, relative to the dispatched event. */
  function append(p: Point, time: number): void {
    const last = samples.at(-1);
    // A stationary pointerup can be hundreds of milliseconds newer than the last
    // movement. Keeping its old time prevents the fading stroke from reappearing.
    if (last?.stroke === stroke && last.x === p.x && last.y === p.y) return;
    const sample = { x: p.x, y: p.y, time: Math.max(last?.time ?? 0, time), stroke };
    const anchor = samples.at(-2);
    if (anchor?.stroke === stroke && last && Math.hypot(anchor.x - last.x, anchor.y - last.y) < 1.5) {
      samples[samples.length - 1] = sample;
    } else samples.push(sample);
  }

  const batch = event?.getCoalescedEvents?.();
  if (event && batch?.length) {
    // Project only deltas from the already-local endpoint. Host offsets and CSS
    // transforms are shared by the entire batch, regardless of device pixel ratio.
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width ? canvas.clientWidth / rect.width : 1;
    const sy = rect.height ? canvas.clientHeight / rect.height : 1;
    for (let i = Math.max(0, batch.length - maxSamples); i < batch.length; i++) {
      const p = batch[i]!;
      append({
        x: point.x + (p.clientX - event.clientX) * sx,
        y: point.y + (p.clientY - event.clientY) * sy
      }, now - Math.max(0, event.timeStamp - p.timeStamp));
    }
  }
  append(point, now);
  if (samples.length > maxSamples) samples.splice(0, samples.length - maxSamples);
}
