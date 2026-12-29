import type { InkRenderers } from "@quirekit/whiteboard-core";
import { whiteboardRecord } from "@quirekit/whiteboard";
import { path } from "../../model/geometry";
import { brushOf } from "../../model/brush";
import type { Item } from "../../model/types";
import { contourScale, contourLimit } from "../../model/ink/contour";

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
  if (controls.length < 3 || controls.length > contourLimit) return item;
  // Quantize once at commit. Never duplicate the full pressure samples or the eraser mask.
  const xy = controls.flatMap(([x, y]) => [Math.round((x! - item.x) * contourScale), Math.round((y! - item.y) * contourScale)]);
  const contour = { version: 1, brush, width, w: item.width, h: item.height, xy };
  return { ...item, customData: { ...data, quirekitContour: contour } };
}
