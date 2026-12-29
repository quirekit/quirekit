import { whiteboardRecord } from "@quirekit/whiteboard";
import type { InkRenderers } from "@quirekit/whiteboard-core";
import { readContour } from "../model/ink/contour";
import { penSamples } from "./brushes/samples";
import { artLayers } from "./brushes/artistic";
import { getStroke } from "perfect-freehand";
import { brushOf } from "../model/brush";
import type { Item, Point } from "../model/types";

const textures = new WeakMap<object, Path2D>();
const silhouettes = new WeakMap<Item, {path:Path2D;d:string; inks: InkRenderers | undefined}>();

/** @param item - Immutable native element. @param points - Scene samples. @param width - Nominal nib width.
 * @param inks - Per-workspace projection table.
 * @returns A closed outline for one fill, so strokes never stack alpha within the same mark.
 */
export function outline(item: Item, points: readonly Point[], width: number, inks?: InkRenderers) {
  const stored = silhouettes.get(item);
  if (stored && stored.inks === inks) return stored;
  const polygon = nibPolygon(item, points, width, inks);
  let d = "";
  if (polygon.length) {
    d = "M"+polygon[0]!.join(" ");
    polygon.forEach(([x,y],index)=>{
      const next=polygon[(index+1)%polygon.length]!;
      d+="Q"+[x,y,(x!+next[0]!)/2,(y!+next[1]!)/2].join(" ");
    });
    d+="Z";
  }
  const result={inks,d,path:new Path2D(d)};
  silhouettes.set(item,result);
  return result;
}

/** @param item - Pressure-sensitive ink. @param points - Unrotated samples. @param width - Nib size.
 * @param inks - Per-workspace projection table.
 * @returns Quadratic outline controls shared by rendering and the eraser.
 */
export function nibPolygon(item: Item, points: readonly Point[], width: number, inks?: InkRenderers) {
  const name = brushOf(item);
  if ((name === "inkWash" || name === "fountain") && whiteboardRecord(item.customData) && item.customData.quirekitNib === 1) {
    const controls = readContour(item, width) ?? inks?.get(name)?.outline?.(item, points, width);
    if (controls) return controls;
  }
  const input = penSamples(item, points.length);
  const fountain = name === "fountain", ink = name === "inkWash";
  const taper = ink && points.length > 3;
  // Keep the historical taper and round nib for unversioned files and the soft brush.
  const polygon = getStroke(
    points.map(({ x, y }, index) => [x, y, Math.min(1, input.pressure(index) + input.tilt(index) * (ink ? 0.5 : 0.22))]),
    {
      size: width * (fountain ? 1.12 : ink ? 1.7 : 1.45),
      thinning: (fountain ? 0.39 : ink ? 0.91 : 0.72) * (input.measured ? 1 : Math.min(1, input.response)),
      smoothing: ink ? 0.7 : 0.55,
      streamline: fountain ? 0.06 : 0.12,
      simulatePressure: !input.measured,
      last: true,
      start: { taper: taper ? width * 0.65 : 0 },
      end: { taper: taper ? width * 2.8 : input.measured || points.length < 4 || fountain ? 0 : width * 2 }
    }
  );
  return polygon;
}

/** @param ctx - Rotated scene target. @param item - Native stroke. @param points - Scene samples.
 * @param inks - Per-workspace projection table.
 * @returns True for pressure ink. Fixed-width presets continue through the native line path.
 */
export function paintInk(ctx: CanvasRenderingContext2D, item: Item, points: readonly Point[], inks?: InkRenderers): boolean {
  const brush = brushOf(item);
  if (brush === "marker" || brush === "highlighter") ctx.lineCap = "square";
  if (brush !== "brush" && brush !== "fountain" && brush !== "inkWash") {
    const layers = artLayers(item, brush, points, ctx.lineWidth, inks);
    if (!layers.length) return false;
    const alpha = ctx.globalAlpha;
    ctx.fillStyle = ctx.strokeStyle;
    for (const layer of layers) {
      ctx.globalAlpha = alpha * layer.opacity;
      const path = textures.get(layer) ?? new Path2D(layer.d);
      textures.set(layer, path);
      if (layer.weight) {
        ctx.lineWidth = layer.weight;
        ctx.stroke(path);
      } else ctx.fill(path);
    }
    return true;
  }
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fill(outline(item, points, ctx.lineWidth, inks).path);
  return true;
}
