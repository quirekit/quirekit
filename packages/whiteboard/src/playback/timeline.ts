import type { DiagramElement as Item } from "../diagram/types";
import type { WhiteboardJson, WhiteboardScene } from "../types";
import { whiteboardRecord } from "../validation";
import type { StrokeTime, WhiteboardPlayback } from "./types";

/**
 * @param item - Imported or locally recorded ink.
 * @returns A validated clock, or nothing for legacy and unrecognised data.
 */
function readTime(item: Item): StrokeTime | undefined {
  if (item.type !== "freedraw" || item.isDeleted || !whiteboardRecord(item.customData)) return;
  const raw = item.customData.quirekitTiming;
  if (!whiteboardRecord(raw) || raw.version !== 1) return;
  const { startMs, offsetsMs } = raw;
  if (typeof startMs !== "number" || !Number.isSafeInteger(startMs) || startMs < 0 || startMs > 31536000000) return;
  if (!Array.isArray(offsetsMs) || offsetsMs[0] !== 0 || !Array.isArray(item.points) || offsetsMs.length !== item.points.length) return;
  let last = 0;
  for (let i = 0; i < offsetsMs.length; i++) {
    const ms = offsetsMs[i], point = item.points[i];
    if (!Number.isInteger(ms) || ms < last || ms > 3600000) return;
    if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return;
    last = ms;
  }
  return { start: startMs, offsets: offsetsMs, at: 0 };
}

/**
 * @param item - Original object, including any eraser or cell clip.
 * @param offsets - Time of the corresponding samples.
 * @param ms - Time elapsed within this stroke.
 * @returns Visible stroke prefix, preserving the exact object once finished.
 */
function prefix(item: Item, offsets: readonly number[], ms: number): Item | undefined {
  if (ms < 0) return;
  if (ms >= offsets[offsets.length - 1]!) return item;
  // Do not drop a cut mask, reveal hidden ink or move the pivot of a rotated object.
  if (item.angle || !whiteboardRecord(item.customData) || "quirekitInkMask" in item.customData) return;
  const end = offsets.findIndex(time => time > ms);
  const start = end - 1, ratio = (ms - offsets[start]!) / (offsets[end]! - offsets[start]!);
  const path = item.points as number[][];
  const points = path.slice(0, end);
  const count = end + Number(ratio > 0);
  if (ratio > 0) points.push([0, 1].map(i => path[start]![i]! + (path[end]![i]! - path[start]![i]!) * ratio));
  const data: Record<string, WhiteboardJson> = { ...item.customData };
  delete data.quirekitContour;
  delete data.quirekitTiming;
  for (const key of ["quirekitSpeed", "quirekitTilt", "quirekitAzimuth"]) {
    const samples = data[key];
    if (Array.isArray(samples)) data[key] = samples.slice(0, count);
  }
  const result: Item = { ...item, points, customData: data };
  if (Array.isArray(item.pressures) && item.pressures.length === path.length) {
    const pressure = item.pressures.slice(0, end);
    const a = item.pressures[start], b = item.pressures[end];
    if (ratio > 0 && Number.isFinite(a) && Number.isFinite(b)) pressure.push(a + (b - a) * ratio);
    result.pressures = pressure;
  }
  return result;
}

/**
 * @param source - A stable snapshot of the current page.
 * @returns A seekable stroke timeline. Reorder the clock, never the layers.
 */
export function whiteboardPlayback(source: WhiteboardScene["elements"]): WhiteboardPlayback {
  const elements = source as readonly Item[];
  const layers = elements.map(readTime);
  const strokes = layers.filter((s): s is StrokeTime => !!s).sort((a, b) => a.start - b.start);
  let durationMs = 0, nextStartMs = 0;
  for (const s of strokes) {
    const length = Math.max(80, s.offsets[s.offsets.length - 1]!);
    s.at = durationMs + (durationMs ? Math.max(0, Math.min(1000, s.start - nextStartMs)) : 0);
    durationMs = s.at + length;
    nextStartMs = Math.max(nextStartMs, s.start + length);
  }
  return {
    durationMs, nextStartMs,
    /**
     * @param elapsedMs - Seek position in preview time.
     * @returns Only the active stroke needs new geometry.
     */
    frame(elapsedMs) {
      if (!durationMs || elapsedMs >= durationMs) return elements;
      const at = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
      const result: Item[] = [];
      for (const [index, item] of elements.entries()) {
        const s = layers[index];
        const shown = s ? prefix(item, s.offsets, at - s.at) : item;
        if (shown) result.push(shown);
      }
      return result;
    }
  };
}
