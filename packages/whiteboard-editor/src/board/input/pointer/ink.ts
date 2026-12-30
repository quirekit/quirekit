import { whiteboardRecord } from "@quirekit/whiteboard";
import { stroke } from "../../model/objects";
import type { Item, PenSettings } from "../../model/types";
import type { Board } from "../../session";
import { scenePoint } from "../../model/geometry";
import type { Camera, Point } from "../../model/types";
import { canvasProjection } from "../coordinates";
import type { Drag } from "../types";
import { exitPoint } from "./writing";

/** @param sample - Screen-relative stylus angles. @returns Bearing of the projected barrel in degrees. */
function bearing(sample: PointerEvent): number {
  const radians = Math.PI / 180;
  return Math.round(Math.atan2(Math.tan((sample.tiltY || 0) * radians), Math.tan((sample.tiltX || 0) * radians)) / radians);
}

/** @param drag - New gesture. @param event - First contact. @param tilt - Record hardware angles when available. */
export function beginInk(drag: Drag, event: PointerEvent, tilt: boolean): void {
  if (Number.isFinite(event.timeStamp)) drag.clock = { down: event.timeStamp, now: event.timeStamp, times: [0] };
  const data = drag.item?.customData;
  if (whiteboardRecord(data) && data.quirekitNib === 1) {
    drag.motion = { time: event.timeStamp, previous: event.timeStamp, speeds: [0] };
  }
  if (event.pointerType !== "pen") return;
  drag.pressure = event.pressure || 0.1;
  drag.pressures = [drag.pressure];
  if (!tilt) return;
  drag.tilt = inclination(event);
  drag.tilts = [drag.tilt];
  if (drag.motion) {
    drag.motion.axis = bearing(event);
    drag.motion.axes = [drag.motion.axis];
  }
}

/** @param drag - Active freehand gesture. @param sample - One hardware or dispatched move. */
function measure(drag: Drag, sample: PointerEvent): void {
  if (drag.clock && Number.isFinite(sample.timeStamp)) drag.clock.now = sample.timeStamp;
  if (drag.tilts) drag.tilt = inclination(sample);
  if (sample.pressure > 0) drag.pressure = sample.pressure;
  if (drag.motion) {
    drag.motion.time = sample.timeStamp;
    if (drag.motion.axes) drag.motion.axis = bearing(sample);
  }
}

/**
 * @param drag - Active stroke with one pressure per retained pen position.
 * @param point - Scene position.
 * @param zoom - CSS pixels per scene unit.
 */
export function appendInkPoint(drag: Drag, point: Point, zoom: number): void {
  if (drag.inkEnded) return;
  const last = drag.points.at(-1)!;
  if (drag.writingArea) {
    const exit = exitPoint(drag.writingArea, last, point);
    if (exit) {
      drag.inkEnded = true;
      point = exit;
    }
  }
  const distance = Math.hypot(last.x - point.x, last.y - point.y) * zoom;
  const motion = drag.motion;
  if (distance <= 0.8) {
    // Pressing in place deposits ink. A stationary lift cannot take it back.
    if (motion && drag.pressures && drag.pressure) {
      const index = drag.points.length - 1;
      drag.pressures[index] = Math.max(drag.pressures[index]!, drag.pressure);
    }
    return;
  }
  if (motion) {
    const dt = motion.time - motion.previous;
    const speed = dt > 0 ? Math.min(255, Math.round(100 * distance / dt)) : motion.speeds.at(-1)!;
    if (motion.speeds.length === 1) motion.speeds[0] = speed;
    motion.speeds.push(speed);
    motion.previous = motion.time;
    motion.axes?.push(motion.axis ?? 0);
  }
  if (drag.clock) {
    const { times, now, down } = drag.clock;
    times.push(Math.min(3600000, Math.max(times.at(-1)!, Math.round(now - down))));
  }
  drag.points.push(point);
  drag.pressures?.push(drag.pressure ?? 0.5);
  drag.tilts?.push(drag.tilt ?? 0);
}

/**
 * @param canvas - Surface receiving the pen move.
 * @param camera - Active view in canvas CSS pixels.
 * @param drag - Current freehand stroke.
 * @param event - Dispatched pen movement.
 * @returns Final local position for the single preview update.
 */
export function penPosition(canvas: HTMLCanvasElement, camera: Camera, drag: Drag, event: PointerEvent): Point {
  const project = canvasProjection(canvas);
  // A short turn can fall entirely between two frames. Retain its samples
  // without rebuilding the stroke or requesting paint for each one.
  const batch = event.getCoalescedEvents?.();
  if (batch) {
    for (const sample of batch) {
      if (sample.pointerId !== event.pointerId) continue;
      measure(drag, sample);
      const point = scenePoint(camera, project(sample.clientX, sample.clientY));
      appendInkPoint(drag, point, camera.k);
    }
  }
  measure(drag, event);
  return project(event.clientX, event.clientY);
}

/** @param sample - Native pen sample. @returns Normalized tilt, neutral on unsupported hardware. */
export function inclination(sample: PointerEvent): number {
  return Math.min(1, Math.hypot(sample.tiltX || 0, sample.tiltY || 0) / 90);
}

/** @param drag - Retained freehand samples. @param settings - Local input choices.
 * @returns A complete stroke with aligned pressure and inclination, independent of future tool changes.
 */
export function inkStroke(drag: Drag, settings: PenSettings): Item {
  const item = drag.item!;
  const last = drag.points.length - 1;
  const indices = drag.straight && last ? [0, last] : undefined;
  let points = indices ? indices.map(i => drag.points[i]!) : drag.points;
  // A centred filter preserves the nib position at both ends. Coalesced hardware samples are processed once per preview.
  if (!indices && settings.smoothing) {
    const amount = settings.smoothing / 100;
    points = points.map((p, i) => {
      if (!i || i === last) return p;
      const a = points[i - 1]!, b = points[i + 1]!;
      return { x: p.x + (a.x + b.x - 2 * p.x) * amount / 3, y: p.y + (a.y + b.y - 2 * p.y) * amount / 3 };
    });
  }
  const pressures = (indices && drag.pressures ? indices.map(i => drag.pressures![i]!) : drag.pressures?.slice()) ?? [];
  const tilt = indices && drag.tilts ? indices.map(i => drag.tilts![i]!) : drag.tilts?.slice();
  const motion = drag.motion;
  const speeds = motion && (indices ? indices.map(i => motion.speeds[i]!) : motion.speeds.slice());
  const axes = motion?.axes;
  const customData = {
    ...(whiteboardRecord(item.customData) ? item.customData : {}),
    ...(settings.pressure !== 50 && { quirekitPressure: settings.pressure }),
    ...(speeds && { quirekitSpeed: speeds }),
    ...(tilt?.some(Boolean) && {
      quirekitTilt: tilt,
      ...(axes && { quirekitAzimuth: indices ? indices.map(i => axes[i]!) : axes.slice() })
    })
  };
  return { ...stroke(item, points), customData, simulatePressure: !drag.pressures, pressures };
}

/** @param board - Active canvas. @param preview - Repaint without committing history.
 * @returns One hold recognizer per mounted surface, cancelled by a new gesture or disposal.
 */
export function holdLine(board: Board, preview: (board: Board, drag: Drag, point: Point) => void) {
  let timer = 0, anchor: Point | undefined;
  /** Clear pending work when focus or pointer ownership changes. */
  function cancel(): void {
    board.win.clearTimeout(timer);
    anchor = undefined;
  }
  board.lifetime.signal.addEventListener("abort", cancel, { once: true });
  return { cancel,
    /** @param drag - Freehand operation. @param point - Scene coordinates of the nib. */
    move(drag: Drag, point: Point): void {
      const k = board.camera.k;
      if (anchor && Math.hypot(point.x - anchor.x, point.y - anchor.y) * k < 4) return;
      cancel();
      drag.straight = false;
      if (Math.hypot(point.x - drag.start.x, point.y - drag.start.y) * k < 24) return;
      anchor = point;
      timer = board.win.setTimeout(() => {
        if (drag.inkEnded || !board.dragging || board.readOnly || board.tool !== "freedraw") return;
        drag.straight = true;
        preview(board, drag, drag.points.at(-1)!);
      }, 550);
    }
  };
}
