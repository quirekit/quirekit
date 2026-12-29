import type { InkRenderers, PaintLayer } from "@quirekit/whiteboard-core";
import { penSamples } from "./samples";
import type { Brush, Item, Point } from "../../model/types";

const texture = new WeakMap<Item, { renderer: unknown; layers: PaintLayer[] }>();

/** @param item - Immutable stroke. @param brush - File identifier. @param points - Scene path.
 * @param width - Nib diameter. @param inks - Renderers installed on this surface.
 * @returns Shared pigment passes. A missing texture remains visible as a translucent carrier.
 */
export function artLayers(item: Item, brush: Brush, points: readonly Point[], width: number, inks?: InkRenderers): PaintLayer[] {
  if (!points.length || ["pen", "marker", "highlighter", "fountain", "inkWash", "brush"].includes(brush)) return [];
  const renderer = inks?.get(brush)?.layers;
  const prior = texture.get(item);
  if (prior && prior.renderer === renderer) return prior.layers;
  const layers = renderer ? renderer(item, points, width) : portable(item, brush, points, width);
  texture.set(item, { renderer, layers });
  return layers;
}

/** @param item - Immutable stroke. @param brush - File preset. @param points - Scene coordinates.
 * @param width - Nib diameter. @returns Pencil or a simple display stroke for uninstalled media.
 */
function portable(item: Item, brush: Brush, points: readonly Point[], width: number): PaintLayer[] {
  if (brush !== "pencil") {
    const d = "M" + points.map(p => p.x + " " + p.y).join("L") + (points.length === 1 ? "l.01 0" : "");
    return [{ d, weight: width * 0.8, opacity: brush === "watercolor" || brush === "spray" ? 0.38 : 0.8 }];
  }
  const samples = penSamples(item, points.length);
  const pressure = (i: number) => (samples.measured ? 0.24 + 0.76 * samples.pressure(i) : 0.86) * (1 + 0.42 * samples.tilt(i));
  const layers: PaintLayer[] = [];
  const count = 7;
  for (let pass = 0; pass < count; pass++) {
    const span = (pass / (count - 1) - 0.5) * width;
    let d = "";
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!,
        a = points[Math.max(0, i - 1)]!,
        b = points[Math.min(i + 1, points.length - 1)]!;
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const grain = Math.sin((i + 1) * 31.17 + pass * 92.53) * width;
      const shift = pressure(i) * (0.84 * span + grain * 0.14);
      d += (i ? "L" : "M") + (p.x - Math.sin(angle) * shift) + " " + (p.y + Math.cos(angle) * shift);
    }
    if (points.length === 1) d += "l.01 0";
    layers.push({ d, weight: width * 0.12, opacity: 0.26 + 0.08 * (pass % 3) });
  }
  return layers;
}
