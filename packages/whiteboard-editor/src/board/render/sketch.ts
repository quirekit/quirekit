import rough from "roughjs";
import { isQuadratic, segmentEnd } from "../model/curves";
import type { Item, Point } from "../model/types";

const generator = rough.generator();
const outline = "#111111";
const interior = "#222222";
const sketches = new WeakMap<Item, { d:string; path: Path2D; solid: boolean; hatch: boolean; width: number }[]>();

/** @param item - Native geometry in local scene units. @returns A path with the same unperturbed anchors as the handles. */
export function boundary(item: Item): string {
  const { width: w, height: h } = item;
  const r = item.roundness ? Math.min(12, w / 4, h / 4) : 0;
  if (item.type === "diamond") {
    const a = w / 2,
      b = h / 2,
      t = r / Math.max(1, Math.hypot(a, b)),
      dx = a * t,
      dy = b * t;
    if (!r) return `M${a} 0L${w} ${b}L${a} ${h}L0 ${b}Z`;
    return `M${a + dx} ${dy}L${w - dx} ${b - dy}Q${w} ${b} ${w - dx} ${b + dy}L${a + dx} ${h - dy}Q${a} ${h} ${a - dx} ${
      h - dy
    }L${dx} ${b + dy}Q0 ${b} ${dx} ${b - dy}L${a - dx} ${dy}Q${a} 0 ${a + dx} ${dy}Z`;
  }
  if (!r) return `M0 0H${w}V${h}H0Z`;
  return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;
}

/** @param item - Linear element. @param points - Resolved centerline. @returns The same quadratic segments used in normal rendering. */
export function centerline(item: Item, points: readonly Point[]): string {
  const exact = isQuadratic(item);
  let d = `M${points[0]!.x - item.x} ${points[0]!.y - item.y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!,
      end = segmentEnd(points, i, item.type === "freedraw" || !!item.roundness, exact);
    d += end === p ? "L" : `Q${p.x - item.x} ${p.y - item.y} `;
    d += `${end.x - item.x} ${end.y - item.y}`;
  }
  return d;
}

/** @param item - Immutable geometry. @param width - Nominal outline. @param points - Line samples. @returns Local paths shared by canvas and static export. */
export function sketchLayers(item:Item,width:number,points?:readonly Point[]) {
  const roughness = Math.max(0, Math.min(2, Number(item.roughness) || 0));
  const fill = item.type !== "arrow" && !!item.backgroundColor && item.backgroundColor !== "transparent";
  const fillStyle = ["hachure", "cross-hatch", "zigzag"].includes(String(item.fillStyle)) ? String(item.fillStyle) : "solid";
  if (!roughness && (!fill || fillStyle === "solid") && !(item.type === "diamond" && item.roundness)) return;
  if (points && (points.length < 2 || points.length > 2048)) return;
  let layers = sketches.get(item);
  if (!layers) {
    // Generate once per immutable object, before zoom or pixel ratio. Limit hatch density on poster-size imports.
    const { width: w, height: h } = item;
    const settings = {
      seed: Number(item.seed) & 0x7fffffff || 1,
      roughness,
      stroke: outline,
      strokeWidth: width,
      ...(fill ? { fill: interior } : {}),
      fillStyle,
      fillWeight: Math.max(0.7, width / 2),
      hachureGap: Math.max(4, width * 3.5, Math.max(w, h) / 120),
      preserveVertices: true,
      disableMultiStroke: !roughness,
      disableMultiStrokeFill: !roughness
    };
    const drawing =
      item.type === "ellipse"
        ? generator.ellipse(w / 2, h / 2, w, h, settings)
        : generator.path(points ? centerline(item, points) : boundary(item), settings);
    layers = generator.toPaths(drawing).map((part) => ({
      d:part.d,path: new Path2D(part.d),
      solid: part.fill === interior,
      hatch: part.stroke === interior,
      width: part.strokeWidth
    }));
    sketches.set(item, layers);
  }
  return layers;
}

/** @param ctx - Scene target with the original outline dash and colors. @param item - Native shape or line.
 * @param points - Optional line samples. @returns Whether the preset requires a generated path.
 */
export function sketch(ctx: CanvasRenderingContext2D, item: Item, points?: readonly Point[]): boolean {
  const layers=sketchLayers(item,ctx.lineWidth,points);
  if(!layers)return false;
  ctx.save();
  ctx.translate(item.x, item.y);
  for (const layer of layers) {
    if (layer.solid) ctx.fill(layer.path);
    else if (layer.hatch) {
      ctx.save();
      // Pattern strokes have their own width and oblique caps. Clip the hatch, leaving the outline free to wobble.
      if (!points) {
        if (item.type === "ellipse") {
          ctx.beginPath();
          ctx.ellipse(item.width / 2, item.height / 2, Math.abs(item.width / 2), Math.abs(item.height / 2), 0, 0, 2 * Math.PI);
          ctx.clip();
        } else ctx.clip(new Path2D(boundary(item)));
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = layer.width;
      ctx.stroke(layer.path);
      ctx.restore();
    } else ctx.stroke(layer.path);
  }
  ctx.restore();
  return true;
}
