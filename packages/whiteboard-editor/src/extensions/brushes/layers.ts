import type { PaintLayer } from "@quirekit/whiteboard-core";
import type { Brush, Item, Point } from "../../board/model/types";
import { penSamples } from "../../board/render/brushes/samples";
import { pigment } from "./pigment";

/** @param item - Document mark. @param brush - Active preset. @param points - Scene samples.
 * @param width - Nib diameter. @returns Textured passes for the two vector backends.
 */
export function layers(item: Item, brush: Brush, points: readonly Point[], width: number): PaintLayer[] {
  if (brush !== "watercolor" && brush !== "calligraphy") return pigment(item, brush, points, width);
  const samples = penSamples(item, points.length);
  const pressure = (i: number) => (samples.measured ? 0.24 + 0.76 * samples.pressure(i) : 0.86) * (1 + 0.42 * samples.tilt(i));
  const layers: PaintLayer[] = [];
  if (brush === "calligraphy") {
    // Sweep a broad, inclined nib along each segment. Keep winding consistent on backtracking strokes.
    const offsets = points.map((p, i) => {
      const r = width * 0.5 * pressure(i);
      return [`${p.x - 0.8 * r} ${p.y + 0.6 * r}`, `${p.x + 0.8 * r} ${p.y - 0.6 * r}`];
    });
    const parts: string[] = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!,
        b = points[i]!;
      const side = 0.6 * (b.x - a.x) + 0.8 * (b.y - a.y) >= 0 ? 0 : 1;
      parts.push(`M${offsets[i - 1]![side]}L${offsets[i]![side]} ${offsets[i]![1 - side]} ${offsets[i - 1]![1 - side]}Z`);
    }
    if (parts.length) layers.push({ d: parts.join(""), opacity: 1, weight: 0 });
    const stem = points.map((p) => p.x + " " + p.y).join("L");
    layers.push({ d: points.length === 1 ? "M" + offsets[0]!.join("L") : "M" + stem, opacity: 1, weight: width * 0.16 });
  } else {
    // Pigment offsets depend only on sample order, so moving or reloading a mark never changes its texture.
    const count = 4;
    for (let pass = 0; pass < count; pass++) {
      const span = (pass / (count - 1) - 0.5) * width;
      let d = "";
      for (let i = 0; i < points.length; i++) {
        const p = points[i]!,
          a = points[Math.max(0, i - 1)]!,
          b = points[Math.min(i + 1, points.length - 1)]!;
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const grain = Math.sin((i + 1) * 31.17 + pass * 92.53) * width;
        const shift = pressure(i) * (span * 0.23 + grain * 0.035);
        d += (i ? "L" : "M") + (p.x - Math.sin(angle) * shift) + " " + (p.y + Math.cos(angle) * shift);
      }
      if (points.length === 1) d += "l.01 0";
      layers.push({ d, weight: width * (1 - 0.17 * pass), opacity: 0.14 });
    }
  }
  return layers;
}
