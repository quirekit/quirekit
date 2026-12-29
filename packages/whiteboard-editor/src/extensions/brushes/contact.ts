import { whiteboardRecord } from "@quirekit/whiteboard";
import type { Item, Point } from "../../board/model/types";
import { penSamples } from "../../board/render/brushes/samples";
import type { NibContact } from "./types";

/** @param value - Sensor series in an imported stroke. @param count - Retained positions.
 * @returns Aligned values, or no data when the samples cannot be matched.
 */
function readings(value: unknown, count: number): number[] {
  return Array.isArray(value) && value.length === count && value.every(Number.isFinite) ? value : [];
}

/** @param point - Pen location. @param major - Long radius. @param minor - Short radius.
 * @param angle - Contact angle in radians. @returns Squared axes projected into the scene.
 */
function ellipse(point: Point, major: number, minor: number, angle: number): NibContact {
  const c = Math.cos(angle), s = Math.sin(angle);
  const base = minor * minor, spread = major * major - base;
  return { x: point.x, y: point.y, xx: base + spread * c * c, xy: spread * c * s, yy: base + spread * s * s };
}

/** @param item - Directional stroke. @param points - Unrotated scene positions.
 * @param width - Nominal brush width. @param brush - Native nib family.
 * @returns One changing footprint along the path, with short strokes preserved.
 */
export function nibContacts(item: Item, points: readonly Point[], width: number, brush: "inkWash" | "fountain"): NibContact[] {
  const input = penSamples(item, points.length);
  const data = whiteboardRecord(item.customData) ? item.customData : {};
  const speeds = readings(data.quirekitSpeed, points.length);
  const bearings = readings(data.quirekitAzimuth, points.length);
  const ink = brush === "inkWash";
  // Unavailable pen pressure is reported as a constant 0.5. Keep real pressure if the pen varies even once.
  const measured = input.measured && !(speeds.length && Array.isArray(item.pressures) && item.pressures.every(p => p === 0.5));
  const contacts: NibContact[] = [];
  let total = 0;
  const distances = measured ? [] : points.map((p, i) => {
    const previous = points[i - 1];
    if (previous) total += Math.hypot(p.x - previous.x, p.y - previous.y);
    return total;
  });

  // Smooth speed fluctuations from batched input. Do not filter away a pressure valley at a hook or a final light stroke.
  /** @param i - Retained sample index. @returns Bounded speed with a neutral fallback. */
  const speed = (i: number) => Math.min(1, Math.max(0, (speeds[i] ?? 45) / 155));
  const last = points.length - 1;
  const assist = Math.min(1, Math.max(0, total / width - 0.75));
  const release = Math.min(1, (speed(last) * 2 + speed(Math.max(0, last - 1)) + speed(Math.max(0, last - 2))) * 0.8);
  const attack = Math.min(width * 1.12, total * 0.36), tail = Math.min(width * 1.65, total * 0.5);

  /** @param p - Contact location. @param i - Sensor index. @param travel - Arc length for unmeasured strokes. */
  function place(p: Point, i: number, travel: number): void {
    const v = (speed(Math.max(0, i - 1)) + speed(i) * 2 + speed(Math.min(last, i + 1))) / 4;
    const tilt = input.tilt(i);
    const axis = ((bearings[i] ?? -35) % 360) * Math.PI / 180;
    let force: number;
    if (measured) {
      const raw = input.pressure(i);
      // Stationary pressure sets the belly. Speed draws the bristles together most strongly under light contact.
      force = raw * (1 - Math.min(1, input.response) * v * (1 - raw) * (ink ? 0.38 : 0.2));
    } else {
      // Mouse and touch lack physical pressure. Only fast exits receive strong assistance, over distance in nib widths.
      const start = attack ? Math.max(0, 1 - travel / attack) : 0;
      const end = tail ? Math.max(0, 1 - (total - travel) / tail) : 0;
      const simulated = (0.72 - 0.43 * v) * (1 - assist * Math.max(0.55 * start, 0.98 * end * release));
      force = Math.max(0, Math.min(1, 0.5 + (simulated - 0.5) * input.response));
    }
    if (ink) {
      // Bristles open under load. Inclination elongates that contact but cannot turn a light lift into a broad stroke.
      const radius = width * (0.012 + 0.67 * force);
      contacts.push(ellipse(p, radius * (1 + tilt * 0.32), radius * (1 - tilt * 0.46), axis));
    } else {
      // A slanted split nib keeps a hairline at minimum pressure and flexes mainly across the tines.
      const slant = -Math.PI / 8;
      const angle = slant + tilt * 0.36 * Math.sin(2 * (axis - slant));
      contacts.push(ellipse(p, width * (0.12 + 0.63 * force), width * (0.065 + 0.095 * force), angle));
    }
  }
  // Sparse mouse input and straightened lines can jump over the entire belly. Add only the two transition points.
  const transitions = [attack, total - tail];
  for (let i = 0; i <= last; i++) {
    const p = points[i]!, prev = points[i - 1];
    const to = distances[i] ?? 0;
    if (prev && !measured && assist) {
      const from = distances[i - 1]!;
      for (const at of transitions) {
        if (from >= at || to <= at) continue;
        const t = (at - from) / (to - from);
        place({ x: prev.x + t * (p.x - prev.x), y: prev.y + t * (p.y - prev.y) }, i, at);
      }
    }
    place(p, i, to);
  }
  return contacts;
}
