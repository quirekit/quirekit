import { area, boxOf, center } from "../../model/geometry";
import { layoutText, transform } from "../../model/objects";
import type { Box, Item, Point } from "../../model/types";
import type { Drag, Handle } from "../types";

const handles: readonly Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

/**
 * @param bounds - Committed selection in scene units.
 * @param point - Press point.
 * @param k - Viewport scale.
 * @returns A handle even if the browser has not yet painted the preceding release.
 */
export function hitGrip(bounds: Box, point: Point, k: number): Handle | undefined {
  return handles.find(grip => {
    if (grip.length === 1 && (grip === "w" || grip === "e" ? bounds.height : bounds.width) * k < 54) return false;
    const x = bounds.x + bounds.width * (grip.includes("w") ? 0 : grip.includes("e") ? 1 : 0.5);
    const y = bounds.y + bounds.height * (grip.includes("n") ? 0 : grip.includes("s") ? 1 : 0.5);
    return Math.hypot(point.x - x, point.y - y) * k <= 10;
  });
}

/** @param owner - Surface document. @returns One persistent hit layer, above even a live iframe. */
export function resizeLayer(owner: Document): HTMLDivElement {
  const layer = owner.createElement("div");
  layer.className = "qk-board-handles";
  layer.hidden = true;
  for (const direction of handles) {
    const knob = owner.createElement("div");
    knob.dataset.handle = direction;
    knob.style.left = direction.includes("w") ? "0" : direction.includes("e") ? "100%" : "50%";
    knob.style.top = direction.includes("n") ? "0" : direction.includes("s") ? "100%" : "50%";
    knob.style.cursor = direction + "-resize";
    layer.append(knob);
  }
  return layer;
}

/** @param box - Original bounds. @param grip - Grabbed edge or corner. @param delta - Total displacement. @returns Target extent with opposite edges fixed. */
function resized(box: Box, grip: Handle, delta: Point): Box {
  const left = grip.includes("w"),
    top = grip.includes("n");
  const width = left || grip.includes("e") ? Math.max(Math.min(box.width, 20), box.width + (left ? -delta.x : delta.x)) : box.width;
  const height = top || grip.includes("s") ? Math.max(Math.min(box.height, 20), box.height + (top ? -delta.y : delta.y)) : box.height;
  return { x: box.x + (left ? box.width - width : 0), y: box.y + (top ? box.height - height : 0), width, height };
}

/**
 * @param items - Immutable gesture source; bound labels are flowed by updateScene.
 * @param drag - Active edge or corner.
 * @param delta - Total displacement in scene units, including any grab offset.
 * @returns Replacement geometry in document order.
 */
export function resizeItems(items: Item[], drag: Drag, delta: Point): Item[] {
  const box = area(items),
    handle = drag.handle ?? "se",
    target = resized(box, handle, delta);
  if(drag.constrain && handle.length===2 && box.width && box.height){
    const x=target.width/box.width, y=target.height/box.height;
    const scale=Math.abs(x-1)>Math.abs(y-1)?x:y;
    target.width=box.width*scale;
    target.height=box.height*scale;
    if(handle.includes("w"))target.x=box.x+box.width-target.width;
    if(handle.includes("n"))target.y=box.y+box.height-target.height;
  }
  const sx = box.width ? target.width / box.width : 1,
    sy = box.height ? target.height / box.height : 1;
  const roots = items.filter(item => !item.containerId);
  if (roots.length === 1 && !roots[0]!.angle && ["rectangle", "diamond", "ellipse", "frame", "embeddable"].includes(roots[0]!.type)) {
    const item = roots[0]!;
    return [
      {
        ...item,
        x: item.x + target.x - box.x,
        y: item.y + target.y - box.y,
        width: Math.max(12, item.width + target.width - box.width),
        height: Math.max(12, item.height + target.height - box.height)
      }
    ];
  }
  // Scale local paths relative to their origin. Preserve rotations by solving the
  // two projected extents when the box is non-singular.
  const scale = handle.length === 1 ? (handle === "n" || handle === "s" ? sy : sx) : Math.min(sx, sy);
  const changed = items.map(item => {
    const p = center(boxOf(item));
    const x = target.x + (p.x - box.x) * sx,
      y = target.y + (p.y - box.y) * sy;
    if (item.type === "text") {
      if (item.containerId) return { ...item, fontSize: Math.max(8, Number(item.fontSize ?? 20) * scale) };
      if (handle === "w" || handle === "e")
        return layoutText({
          ...item,
          x: x - (item.width * sx) / 2,
          y: y - (item.height * sy) / 2,
          autoResize: false,
          width: item.width * sx
        });
      return transform(item, { x: x - p.x, y: y - p.y }, scale, p);
    }
    const c = Math.abs(Math.cos(Number(item.angle ?? 0))),
      s = Math.abs(Math.sin(Number(item.angle ?? 0)));
    const det = c * c - s * s,
      before = boxOf(item);
    const w = (before.width * sx * c - before.height * sy * s) / det,
      h = (before.height * sy * c - before.width * sx * s) / det;
    if (Math.abs(det) < 0.05 || w < 0 || h < 0) return transform(item, { x: x - p.x, y: y - p.y }, scale, p);
    const ax = item.width ? w / item.width : sx,
      ay = item.height ? h / item.height : sy;
    const next: Item = { ...item, x: x + (item.x - p.x) * ax, y: y + (item.y - p.y) * ay, width: w, height: h };
    if (Array.isArray(item.points)) next.points = (item.points as number[][]).map(([a, b]) => [a! * ax, b! * ay]);
    return next;
  });
  const actual = area(changed);
  const offset = {
    x: target.x - actual.x + (handle.includes("w") ? target.width - actual.width : 0),
    y: target.y - actual.y + (handle.includes("n") ? target.height - actual.height : 0)
  };
  return changed.map(item => transform(item, offset));
}
