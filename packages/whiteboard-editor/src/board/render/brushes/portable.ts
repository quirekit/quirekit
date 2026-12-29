import type { InkRenderers } from "@quirekit/whiteboard-core";
import { whiteboardRecord } from "@quirekit/whiteboard";
import { path } from "../../model/geometry";
import { brushOf } from "../../model/brush";
import type { Item } from "../../model/types";

const scale = 256;
const limit = 100000;

/** @param item - Fresh stroke or explicitly restyled object.
 * @param inks - Renderers installed in this workspace.
 * @returns Versioned local spline controls independent of the creating plug-in.
 */
export function recordContour(item: Item, inks: InkRenderers): Item {
  if (item.type !== "freedraw" || !whiteboardRecord(item.customData)) return item;
  const data = item.customData;
  const brush = brushOf(item);
  const build = inks.get(brush)?.outline;
  if (!build || data.quirekitNib !== 1 || data.quirekitInkMask) return item;
  const width = Number(item.strokeWidth ?? 2);
  const controls = build(item, path(item), width);
  if (controls.length < 3 || controls.length > limit) return item;
  // Quantize once at commit. Never duplicate the full pressure samples or the eraser mask.
  const xy = controls.flatMap(([x, y]) => [Math.round((x! - item.x) * scale), Math.round((y! - item.y) * scale)]);
  const contour = { version: 1, brush, width, w: item.width, h: item.height, xy };
  return { ...item, customData: { ...data, quirekitContour: contour } };
}

/** @param item - Untrusted document object. @param width - Effective stroke width.
 * @returns World controls for a matching stroke. Clipped ink always uses its own mask.
 */
export function readContour(item: Item, width: number): number[][] | undefined {
  const data = item.customData;
  if (!whiteboardRecord(data) || data.quirekitInkMask) return;
  const shape = data.quirekitContour;
  if (!whiteboardRecord(shape) || shape.version !== 1 || shape.brush !== brushOf(item) || shape.width !== width) return;
  const { xy, w, h } = shape;
  if (typeof w !== "number" || typeof h !== "number" || !Number.isFinite(w) || !Number.isFinite(h) || w < 0 || h < 0 ||
      !Array.isArray(xy) || xy.length < 6 || xy.length > limit * 2 || xy.length % 2) return;
  const sx = w ? item.width / w : 1, sy = h ? item.height / h : 1;
  const result: number[][] = [];
  for (let i = 0; i < xy.length; i += 2) {
    const x = xy[i], y = xy[i + 1];
    if (typeof x !== "number" || typeof y !== "number" || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return;
    const dx = x / scale * sx, dy = y / scale * sy;
    if (!(Math.abs(dx) <= 1e7 && Math.abs(dy) <= 1e7)) return;
    result.push([item.x + dx, item.y + dy]);
  }
  return result;
}
