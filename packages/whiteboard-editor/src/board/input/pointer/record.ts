import { whiteboardPlayback, whiteboardRecord } from "@quirekit/whiteboard";
import type { Item, Scene } from "../../model/types";
import type { Drag } from "../types";
import { updateScene } from "../../model/scene";

// 同一页连续落笔只做一次加法。撤销、换页和重开后从对应的快照续写。
const clocks = new WeakMap<Scene, { end: number; lift: number }>();

/**
 * @param scene - Page before the gesture.
 * @param item - Final geometry after snapping and clipping.
 * @param drag - Captured samples for the committed stroke.
 * @returns One history entry containing geometry and its matching timestamps.
 */
export function recordedStroke(scene: Scene, item: Item, drag: Drag): Scene {
  const clock = drag.clock;
  if (!clock || !Array.isArray(item.points)) return updateScene(scene, [item]);
  const offsetsMs = drag.straight && clock.times.length > 1 ? [0, clock.times.at(-1)!] : clock.times;
  if (offsetsMs.length !== item.points.length || !offsetsMs.length) return updateScene(scene, [item]);
  const previous = clocks.get(scene);
  const gap = previous ? Math.max(0, Math.min(1000, Math.round(clock.down - previous.lift))) : 0;
  const startMs = Math.min(31536000000, previous ? previous.end + gap : whiteboardPlayback(scene.elements).nextStartMs);
  const data = whiteboardRecord(item.customData) ? item.customData : {};
  const timed = { ...item, customData: { ...data, quirekitTiming: { version: 1, startMs, offsetsMs } } };
  const next = updateScene(scene, [timed]);
  clocks.set(next, { end: startMs + Math.max(80, offsetsMs.at(-1)!), lift: clock.now });
  return next;
}
