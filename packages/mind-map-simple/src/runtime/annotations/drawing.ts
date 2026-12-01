import type { MindMapAnnotation } from "@quirekit/mind-map";
import { annotationBounds } from "./geometry";
import { measureAnnotationCaption, placeBoundaryCaption, relationBaseline } from "./placement";
import { annotationRelationCurve, type AnnotationRelationCurve } from "./relation";
import type { AnnotationTopicGeometry } from "./types";

/** @param parent - Owned SVG parent. @param tag - Native SVG element. @param attrs - Safe numeric/style attributes.
 * @returns Appended element, never parsed from user markup. */
export function annotationElement<K extends keyof SVGElementTagNameMap>(parent: SVGElement, tag: K,
  attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const element = parent.ownerDocument.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  parent.append(element); return element;
}

/** Marks the parts of an annotation that select it on click and edit its caption on double-click. */
export const ANNOTATION_HIT_ATTRIBUTE = "data-qk-mind-annotation-hit";

/** @param curve - Cubic relation curve. @returns SVG path data. */
export function relationPathData(curve: Pick<AnnotationRelationCurve, "start" | "startControl" | "endControl" | "end">): string {
  const { start: a, startControl: b, endControl: c, end: d } = curve;
  return `M${a.x},${a.y} C${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`;
}

/**
 * Draws a relation's dashed cubic curve and its arrowhead; shared by saved relations and the preview
 * shown while a target is chosen.
 * @param parent - Owned SVG parent. @param curve - Cubic curve; the arrow points along the end handle. @param color - Resolved color.
 */
export function drawAnnotationRelationCurve(parent: SVGElement, curve: Pick<AnnotationRelationCurve, "start" | "startControl" | "endControl" | "end">, color: string): void {
  annotationElement(parent, "path", { d: relationPathData(curve), fill: "none", stroke: color, "stroke-width": 1.5, "stroke-dasharray": "6 4" });
  const { x: bx, y: by } = curve.end;
  // A handle lying on the end gives no direction; fall back to the other handle, then the start.
  const from = [curve.endControl, curve.startControl, curve.start].find(point => Math.hypot(point.x - bx, point.y - by) > 0.5) ?? curve.start;
  const { x: cx, y: cy } = from;
  const length = Math.max(1, Math.hypot(bx - cx, by - cy)), ux = (bx - cx) / length, uy = (by - cy) / length;
  annotationElement(parent, "polygon", { points: `${bx},${by} ${bx - 10 * ux + 4 * uy},${by - 10 * uy - 4 * ux} ${bx - 10 * ux - 4 * uy},${by - 10 * uy + 4 * ux}`, fill: color });
}

/** @param text - Literal caption. @returns Bounded Unicode lines used consistently for placement and drawing. */
function captionLines(text: string): string[] { return text.split("\n").flatMap(line => line.match(/.{1,16}/gu) ?? [""]); }

/** @param parent - Annotation group. @param text - Literal caption. @param x - Caption center. @param y - First baseline.
 * @param color - Resolved color. @param surface - Host surface behind text. @param id - Owning annotation, for double-click editing. */
function caption(parent: SVGGElement, text: string, x: number, y: number, color: string, surface: string, id: string): void {
  if (!text) return;
  const box = annotationElement(parent, "g", { [ANNOTATION_HIT_ATTRIBUTE]: id, "pointer-events": "all", cursor: "text" });
  const label = annotationElement(box, "text", { x, y, fill: color, "font-size": 14, "text-anchor": "middle" });
  const lines = captionLines(text);
  lines.forEach((line, index) => { annotationElement(label, "tspan", { x, dy: index ? 19 : 0 }).textContent = line; });
  const bounds = label.getBBox();
  const backdrop = annotationElement(box, "rect", { x: bounds.x - 5, y: bounds.y - 3, width: bounds.width + 10,
    height: bounds.height + 6, rx: 4, fill: surface });
  box.insertBefore(backdrop, label);
}

/** @param item - Validated semantic object. @param geometry - Completed visible topic geometry.
 * @returns The drawn relation curve, or undefined for groups and hidden endpoints.
 * @param layer - Owned SVG layer. @param primary - Host accent. @param surface - Host caption surface. */
export function drawMindMapAnnotation(item: MindMapAnnotation, geometry: ReadonlyMap<string, AnnotationTopicGeometry>,
  layer: SVGGElement, primary: string, surface: string, selected = false): AnnotationRelationCurve | undefined {
  const color = item.color ?? primary;
  /** @param group - Annotation group. @param tag - Outline element. @param attrs - Its geometry. Draws a halo when selected and a wide click target. */
  const outline = (group: SVGGElement, tag: "path" | "rect", attrs: Record<string, string | number>) => {
    if (selected) annotationElement(group, tag, { ...attrs, fill: "none", stroke: color, "stroke-opacity": 0.25, "stroke-width": 7 });
    annotationElement(group, tag, { ...attrs, fill: "none", stroke: "transparent", "stroke-width": 12, "pointer-events": "stroke", [ANNOTATION_HIT_ATTRIBUTE]: item.id });
  };
  if (item.kind === "relation") {
    const source = geometry.get(item.from)?.node, target = geometry.get(item.to)?.node;
    if (!source || !target) return undefined;
    const size = item.text ? measureAnnotationCaption(captionLines(item.text)) : null;
    const others = [...geometry.values()].map(topic => topic.node).filter(node => node !== source && node !== target);
    const curve = annotationRelationCurve(item, source, target, others, size), anchor = curve.caption;
    const group = annotationElement(layer, "g", { "data-qk-mind-annotation": item.id, "data-kind": item.kind });
    outline(group, "path", { d: relationPathData(curve) });
    drawAnnotationRelationCurve(group, curve, color);
    if (size) caption(group, item.text, anchor.x, relationBaseline(anchor.y, size), color, surface, item.id);
    return curve;
  }
  const topics = item.topicIds.flatMap(id => { const value = geometry.get(id); return value ? [value] : []; });
  if (!topics.length) return undefined;
  const bounds = annotationBounds(topics.map(topic => topic.subtree));
  const group = annotationElement(layer, "g", { "data-qk-mind-annotation": item.id, "data-kind": item.kind });
  if (item.kind === "boundary") {
    const frame = { x: bounds.x - 12, y: bounds.y - 14, width: bounds.width + 24, height: bounds.height + 28, rx: 10 };
    annotationElement(group, "rect", { ...frame, fill: color, "fill-opacity": 0.06, stroke: color, "stroke-width": 1.5, "stroke-dasharray": "5 4" });
    outline(group, "rect", frame);
    if (item.text) {
      const baseline = bounds.y - 24 - (captionLines(item.text).length - 1) * 19;
      const outside = [...geometry.values()].map(topic => topic.node).filter(node => node.x >= bounds.x + bounds.width || node.x + node.width <= bounds.x
        || node.y >= bounds.y + bounds.height || node.y + node.height <= bounds.y);
      caption(group, item.text, placeBoundaryCaption(bounds, outside, measureAnnotationCaption(captionLines(item.text)), baseline), baseline, color, surface, item.id);
    }
  } else {
    const side = topics.every(topic => topic.side === "left") ? -1 : 1;
    const x = side === 1 ? bounds.x + bounds.width + 20 : bounds.x - 20, y = bounds.y - 4, bottom = bounds.y + bounds.height + 4;
    const bracket = `M${x - side * 8},${y} H${x} V${bottom} H${x - side * 8}`;
    outline(group, "path", { d: bracket });
    annotationElement(group, "path", { d: bracket, fill: "none", stroke: color, "stroke-width": 1.5 });
    const chars = Math.min(16, Math.max(...item.text.split("\n").map(line => Array.from(line).length)));
    caption(group, item.text, x + side * (chars * 7 + 18), (y + bottom) / 2 + 5 - (captionLines(item.text).length - 1) * 19 / 2, color, surface, item.id);
  }
}
