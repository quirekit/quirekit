import { whiteboardRecord } from "@quirekit/whiteboard";
import { brushOf } from "../brush";
import type { Item } from "../types";

/** Scene units are encoded as fixed-point integers in version 1. */
export const contourScale = 256;
export const contourLimit = 100000;

/** @param item - Untrusted document object. @param width - Effective stroke width.
 * @returns World controls for a matching stroke. Clipped ink always uses its own mask.
 */
export function readContour(item: Item, width: number): number[][] | undefined {
  const data = item.customData;
  if (item.type !== "freedraw" || !whiteboardRecord(data) || data.quirekitInkMask || data.quirekitNib !== 1) return;
  const brush = brushOf(item);
  if (brush !== "inkWash" && brush !== "fountain") return;
  const shape = data.quirekitContour;
  if (!whiteboardRecord(shape) || shape.version !== 1 || shape.brush !== brush || shape.width !== width) return;
  const { xy, w, h } = shape;
  if (typeof w !== "number" || typeof h !== "number" || !Number.isFinite(w) || !Number.isFinite(h) || w < 0 || h < 0 ||
      !Array.isArray(xy) || xy.length < 6 || xy.length > contourLimit * 2 || xy.length % 2) return;
  const sx = w ? item.width / w : 1, sy = h ? item.height / h : 1;
  const result: number[][] = [];
  for (let i = 0; i < xy.length; i += 2) {
    const x = xy[i], y = xy[i + 1];
    if (typeof x !== "number" || typeof y !== "number" || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return;
    const dx = x / contourScale * sx, dy = y / contourScale * sy;
    if (!(Math.abs(dx) <= 1e7 && Math.abs(dy) <= 1e7)) return;
    result.push([item.x + dx, item.y + dy]);
  }
  return result;
}
