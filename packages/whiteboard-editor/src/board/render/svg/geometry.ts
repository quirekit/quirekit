import type { InkRenderers } from "@quirekit/whiteboard-core";
import type { Item } from "../../model/types";
import { path } from "../../model/geometry";
import { brushOf } from "../../model/brush";
import { sticky } from "../../model/objects";
import { artLayers } from "../brushes/artistic";
import { outline } from "../ink";
import { marker } from "../markers";
import { boundary, centerline, sketchLayers } from "../sketch";

/** @param parent - Export tree. @param name - SVG primitive. @param attrs - Numeric geometry or normalized styles. @returns Appended static element. */
export function add(parent: Element, name: string, attrs: Record<string, string | number> = {}): Element {
  const element = parent.ownerDocument.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  parent.append(element);
  return element;
}

/** @param parent - Local coordinates. @param item - Shape. @returns Same boundary used to clip hatching. */
function shape(parent: Element, item: Item): Element {
  const { width, height } = item;
  if (item.type === "ellipse") return add(parent, "ellipse", { cx: width / 2, cy: height / 2, rx: width / 2, ry: height / 2 });
  if (sticky(item) || item.type === "embeddable") return add(parent, "rect", { width, height, rx: sticky(item) ? 3 : 12 });
  return add(parent, "path", { d: boundary(item) });
}

/** @param group - Already rotated about the object's true center. @param item - Shape or path. @param stroke - Resolved color. @param fill - Background color. @param index - Local clip identifier.
 * @param inks - Optional brush renderers for this surface.
 */
export function geometry(group: Element, item: Item, stroke: string, fill: string, index: number, inks?: InkRenderers): void {
  const width = Math.max(0.25, Number(item.strokeWidth ?? 2));
  const points = Array.isArray(item.points) ? path(item) : undefined;
  if (points && !points.length) return;
  const brush = item.type === "freedraw" ? brushOf(item) : null;
  if (points && brush) {
    const layers = artLayers(item, brush, points, width, inks);
    for (const layer of layers) add(group, "path", {
      d: layer.d, opacity: layer.opacity, fill: layer.weight ? "none" : stroke,
      stroke: layer.weight ? stroke : "none", "stroke-width": layer.weight, "stroke-linecap":"round", "stroke-linejoin":"round"
    });
    if (layers.length) return;
  }
  if (points && (brush === "brush" || brush === "fountain" || brush === "inkWash")) {
    add(group, "path", { d: outline(item, points, width, inks).d, fill: stroke });
    return;
  }
  const local = add(group, "g", {
    transform: `translate(${item.x} ${item.y})`,
    stroke,
    fill: item.type === "arrow" || brush ? "none" : fill,
    "stroke-width": width,
    "stroke-linecap": brush === "marker" || brush === "highlighter" ? "square" : "round",
    "stroke-linejoin": "round",
    "stroke-dasharray": item.strokeStyle === "dashed" ? "10 7" : item.strokeStyle === "dotted" ? "1 6" : "none"
  });
  const layers = brush || sticky(item) ? undefined : sketchLayers(item, width, points);
  if (layers) {
    if (!points && layers.some((layer) => layer.hatch)) shape(add(local, "clipPath", { id: "hatch" + index }), item);
    for (const layer of layers) {
      if (layer.solid) add(local, "path", { d: layer.d, stroke: "none" });
      else if (layer.hatch)
        add(local, "path", {
          d: layer.d,
          fill: "none",
          stroke: fill,
          "stroke-width": layer.width,
          "stroke-dasharray": "none",
          ...(!points && { "clip-path": "url(#hatch" + index + ")" })
        });
      else add(local, "path", { d: layer.d, fill: "none" });
    }
  } else if (points) add(local, "path", { d: centerline(item, points) + (points.length === 1 ? "l0.01 0" : "") });
  else shape(local, item);
  if (points)
    for (const tail of [true, false]) {
      const mark = marker(points, tail ? item.startArrowhead : item.endArrowhead, tail, width);
      if (mark)
        add(group, "path", {
          transform: `translate(${mark.tip.x} ${mark.tip.y}) rotate(${(mark.angle * 180) / Math.PI})`,
          d: mark.d,
          stroke,
          "stroke-width": width,
          "stroke-linejoin": "round",
          "stroke-linecap": "round",
          fill: mark.hollow ? "white" : mark.fill ? stroke : "none"
        });
    }
}
