import type { Brush, Item, Point } from "../../board/model/types";
import { penSamples } from "../../board/render/brushes/samples";
import type { PaintLayer } from "@quirekit/whiteboard-core";

/** @param value - Projected coordinate. @returns Sub-pixel path coordinate. */
function compact(value: number): number {
  return Math.round(value * 100) / 100;
}

/** @param index - Sample number. @param channel - Independent particle stream.
 * @returns Stable grain unaffected by canvas position, scale or repaint count.
 */
function grain(index: number, channel: number): number {
  const n = Math.sin(index * 123.719 + channel * 73.157) * 23517.27;
  return n - Math.floor(n);
}

/** @param item - Stroke with optional physical input. @param brush - Ink family.
 * @param points - Unrotated scene path. @param width - Nominal diameter.
 * @returns Bounded pigment passes. Paths are reused in SVG export.
 */
export function pigment(item: Item, brush: Brush, points: readonly Point[], width: number): PaintLayer[] {
  const { pressure, tilt } = penSamples(item, points.length);
  const layers: PaintLayer[] = [];
  const spray = brush === "spray",
    powder = brush === "chalk";
  const dry = brush === "dry",
    flat = brush === "flat";
  const line = points.map((p) => compact(p.x) + " " + compact(p.y)).join("L") + (points.length === 1 ? "l.01 0" : "");
  if (!dry && !flat) {
    layers.push({ d: "M" + line, weight: width * (spray ? 0.36 : 0.75), opacity: spray ? 0.12 : powder ? 0.31 : 0.63 });
  }
  // A broad brush carries parallel bristles, while wax follows a rough, pressure-dependent normal.
  if (!spray) {
    const count = flat ? 9 : 12;
    for (let pass = 0; pass < count; pass++) {
      let d = "",
        down = false;
      const span = pass / (count - 1) - 0.5;
      for (let i = 0; i < points.length; i++) {
        const p = points[i]!,
          a = points[Math.max(0, i - 1)]!,
          b = points[Math.min(points.length - 1, i + 1)]!;
        const noise = grain(i, pass + 3),
          force = pressure(i);
        if (!flat && points.length > 1 && noise < (dry ? 0.28 - force * 0.18 : powder ? 0.24 : 0.09)) {
          down = false;
          continue;
        }
        const angle = flat ? 0.26 + tilt(i) * 0.8 : Math.atan2(b.y - a.y, b.x - a.x);
        const texture = flat ? 0.014 : dry ? 0.05 : powder ? 0.23 : 0.13;
        const offset = width * (span + (noise - 0.5) * texture) * (0.7 + force * 0.45 + tilt(i) * 0.48);
        d += (down ? "L" : "M") + compact(p.x - Math.sin(angle) * offset) + " " + compact(p.y + Math.cos(angle) * offset);
        if (!down) d += "l.01 0";
        down = true;
      }
      if (d)
        layers.push({
          d,
          weight: width * (flat ? 0.14 : dry ? 0.056 : 0.089),
          opacity: flat ? 0.73 : dry ? 0.56 + 0.42 * grain(pass, 8) : powder ? 0.42 : 0.64
        });
    }
  }
  if (!spray && !powder && brush !== "crayon") return layers;
  // Spread the particle budget over the entire path, including a single long, straight segment.
  const dots = ["", "", ""];
  const ends = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!;
    ends.push(ends[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const length = ends[ends.length - 1]!;
  const limit = Math.floor(24000 / (spray ? 29 : 9)) - 1;
  const intervals = Math.min(limit, Math.ceil(length / Math.max(1, width * 0.15)));
  let index = 0,
    segment = 0;
  for (let step = 0; step <= intervals && points.length; step++) {
    const at = (length * step) / (intervals || 1);
    while (segment < points.length - 1 && ends[segment]! < at) segment++;
    const previous = Math.max(0, segment - 1);
    const a = points[previous]!,
      b = points[segment]!;
    const t = (at - ends[previous]!) / (ends[segment]! - ends[previous]! || 1);
    const x = a.x + (b.x - a.x) * t,
      y = a.y + (b.y - a.y) * t;
    const force = pressure(previous) * (1 - t) + pressure(segment) * t;
    const angle = tilt(previous) * (1 - t) + tilt(segment) * t;
    const radius = width * (spray ? 0.65 : 0.49) * (0.8 + force * 0.36 + angle * 0.55);
    const density = spray ? 11 + Math.round(force * 18) : 9;
    for (let j = 0; j < density; j++, index++) {
      const direction = grain(index, 2) * Math.PI * 2;
      const r = radius * (spray ? grain(index, 3) : Math.sqrt(grain(index, 3)));
      dots[index % 3] += "M" + compact(x + Math.cos(direction) * r) + " " + compact(y + Math.sin(direction) * r) + "l.01 0";
    }
  }
  dots.forEach((d, i) => layers.push({ d, opacity: (spray ? 0.14 : 0.38) + i * 0.105, weight: width * (0.044 + 0.023 * i) }));
  return layers;
}
